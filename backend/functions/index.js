const { onRequest } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const logger = require("firebase-functions/logger");
const express = require("express");
const Stripe = require("stripe");
const crypto = require("crypto");
const { defineSecret } = require("firebase-functions/params");
const { FieldValue, Timestamp } = require("firebase-admin/firestore");
const { admin, database, storage, storageStatusDatabase } = require("./firebase");
const {
  ENQUIRY_STATUS,
  LISTING_STATUS,
  USER_ROLES,
  normalizeUkPostcode,
  isValidUkPostcode,
  validateAdminCarPayload,
  validateAdminEnquiryPayload,
  validateAdminUserPayload,
  validateEnquiryPayload,
  validateListingPayload,
  validatePublishListing,
  validateSellerPublishRequirements,
  hasActiveSubscription,
  selectVehicleHistoryForPublish,
  prepareVehicleHistoryUpdate,
} = require("./validators");
const {
  DEALER_STATUS,
  DEALER_LISTING_STATUS,
  DEALER_APPLICATION_STATUS,
  canTransitionApplication,
  normalizedEmailHash,
  publicDealerCar,
  serializePublicDealer,
  serializeDealer,
  serializeAdminDealer,
  serializeDealerApplication,
  validateDealerApplication,
} = require("./dealers");
const { sendDealerActivationEmail, sendDealerPlanActivatedEmail } = require("./dealerEmail");
const { approveDealer: approveDealerLifecycle, createRequireDealer, resendDealerActivation: resendDealerActivationLifecycle } = require("./dealerLifecycle");
const { VehicleLookupError, fetchVehicleCheckReport, lookupVehicle } = require("./vehicleLookup");
const { refreshVehicleDataForPublish } = require("./vehiclePublish");
const { createVehicleCheckStore } = require("./vehicleCheckStore");
const { publicCar, safeVehicleLookup } = require("./publicCar");
const { EnquiryEmailDeliveryError, sendEnquiryEmail } = require("./enquiryEmail");
const { DEFAULT_OWNER_ID: SCS_OWNER_ID, syncScsStock } = require("./scsImporter");
const { updateScsStockStatus } = require("./scsStockAdmin");
const { DEALER_TIERS, publicDealerTiers, getEffectiveTiers } = require("./dealerTiers");
const { createAdminAuth } = require("./adminRoles");
const { createAuditLog, actorFromRequest } = require("./adminAudit");
const { createAdminRouter, createPublicHooks } = require("./adminRoutes");
const { recordInvoiceEvent, recordRefund } = require("./adminPayments");
const { isModeratedOut, setOwnerSuspensionHide } = require("./adminModeration");
const { listingKind, LISTING_KIND_LABELS } = require("./adminStats");
const { LEGAL_POLICY_VERSION, buildSubscriptionAcceptance, validateSubscriptionAcknowledgement } = require("./legal");
const { buildSellerCheckoutUrls, createCustomerPortalSession, unpublishPublicListingsAfterAccessEnds, validateRecurringPrice } = require("./billing");
const { applyDealerSubscriptionLifecycle, cancelDeletedAccountSubscription, processDueAccountDeletions } = require("./accountLifecycle");
const { createAccountRoutes, createRequireAccountActive } = require("./accountRoutes");
const { sellerPlanPatch, isPublicMarketplaceCar, dealerSubmission, validateSellerIdentity, validatePrivateImageReferences, dateMillis } = require("./sellerPolicy");
const { protectExistingSellerMedia } = require("./sellerRetirementMedia");
const { normalizeRegistration, validateBulkRows, validateLookupRequest, lookupRegistrations } = require("./dealerBulk");
const { createSellerMediaRouter, prepareSellerListingImages, finalizeSellerListingImages, scrubPrivateImageTokens } = require("./sellerMedia");

const dealershipUrl = () => (process.env.DEALER_FRONTEND_URL || "https://dealer.mintmotor.co.uk").replace(/\/$/, "");

const app = express();
const stripeSecretKey = defineSecret("STRIPE_SECRET_KEY_MINT");
const stripeWebhookSecret = defineSecret("STRIPE_WEBHOOK_SECRET_MINT");
const vehicleCheckStore = createVehicleCheckStore({ database, fetchReport: fetchVehicleCheckReport });

function getConfiguredSecret(name, secretParameter) {
  if (process.env[name]) return process.env[name];
  try {
    return secretParameter.value() || "";
  } catch {
    return "";
  }
}

function getStripeClient() {
  const key = getConfiguredSecret("STRIPE_SECRET_KEY_MINT", stripeSecretKey) || process.env.STRIPE_SECRET_KEY;
  return key ? new Stripe(key) : null;
}

// Validates required Stripe environment variables and secrets for seller billing
function getMissingStripeBillingConfig(stripeClient = getStripeClient()) {
  return [
    ["STRIPE_SECRET_KEY_MINT", stripeClient],
    ["STRIPE_SELLER_PRICE_ID", process.env.STRIPE_SELLER_PRICE_ID],
  ]
    .filter(([, value]) => !value)
    .map(([name]) => name);
}

app.post("/billing/webhook", express.raw({ type: "application/json" }), async (req, res) => {
  const stripe = getStripeClient();
  const webhookSecret = getConfiguredSecret("STRIPE_WEBHOOK_SECRET_MINT", stripeWebhookSecret) || process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !webhookSecret) {
    res.status(503).json({ error: "Stripe webhook is not configured." });
    return;
  }

  const signature = req.get("stripe-signature");
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, signature, webhookSecret);
  } catch (error) {
    logger.warn("Stripe webhook signature verification failed", error);
    res.status(400).send("Invalid Stripe signature.");
    return;
  }

  try {
    await handleStripeEvent(event, stripe);
    res.json({ received: true });
  } catch (error) {
    logger.error("Failed to handle Stripe webhook", error);
    res.status(500).json({ error: "Unable to process Stripe webhook." });
  }
});

app.use(express.json({ limit: "2mb" }));

app.use((req, res, next) => {
  res.set("Access-Control-Allow-Origin", req.get("origin") || "*");
  res.set("Vary", "Origin");
  res.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
  res.set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");

  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return;
  }

  next();
});

app.use(createSellerMediaRouter({ admin, database, storage, storageStatusDatabase, logger }));

async function syncSellerStorageStatus(id, car, accountActive = true) {
  if (!storageStatusDatabase) return;
  await storageStatusDatabase.collection("storageSellerListings").doc(id).set({
    ownerId: car.ownerId || "", sellerType: car.sellerType || "private",
    listingPlan: car.listingPlan || "", visibility: car.visibility || "public", status: car.status || "draft",
    legacyPublicUntil: Number.isFinite(dateMillis(car.legacyPublicUntil)) ? Timestamp.fromMillis(dateMillis(car.legacyPublicUntil)) : null,
    accountActive,
  });
}

// Persist the private copies before revoking the old public URLs. Both phases are
// retryable; revocation must never delete the only recoverable copy of a photo.
async function protectPrivateSellerImages(id, car) {
  const progressRef = database.collection("sellerPlanRetirementMedia").doc(id);
  const progress = (await progressRef.get()).data();
  const plan = progress?.status === "prepared" ? progress.plan : await prepareSellerListingImages({ bucket: storage.bucket(), car, carId: id, dryRun: false });
  if (progress?.status !== "prepared") await progressRef.set({ status: "prepared", plan, inputImages: car.images || [], updatedAt: FieldValue.serverTimestamp() });
  if (plan.changed) await database.collection("cars").doc(id).set({ images: plan.images }, { merge: true });
  await finalizeSellerListingImages({ bucket: storage.bucket(), plan, persistedImages: plan.images, dryRun: false });
  await progressRef.set({ status: "complete", updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  return plan.images;
}

app.use("/me/account-deletion", createAccountRoutes({
  admin,
  database,
  storageStatusDatabase,
  storage,
  getStripeClient,
  timestamp: () => FieldValue.serverTimestamp(),
  logger,
}));

async function optionalAuth(req, _res, next) {
  const header = req.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";

  if (!token) {
    next();
    return;
  }

  try {
    req.user = await admin.auth().verifyIdToken(token);
  } catch (error) {
    logger.warn("Invalid auth token", error);
  }

  next();
}

async function requireAuth(req, res, next) {
  const header = req.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";

  if (!token) {
    res.status(401).json({ error: "Authentication is required." });
    return;
  }

  try {
    req.user = await admin.auth().verifyIdToken(token);
    next();
  } catch (error) {
    logger.warn("Auth verification failed", error);
    res.status(401).json({ error: "Invalid authentication token." });
  }
}

// Main-site and dealer accounts are role-locked: a dealer account cannot buy or sell as a private user.
function rejectDealerAccount(req, res, next) {
  if (req.user?.role === USER_ROLES.DEALER) {
    res.status(403).json({ code: "DEALER_ACCOUNT", error: "This is a dealer account. Use the Mint Motor Dealer Portal." });
    return;
  }
  next();
}

// Admin roles, per-route permissions and confirmation for critical actions live in adminRoles.js.
const adminAuth = createAdminAuth({ admin, database, logger });
const { requirePermission, requireConfirmation } = adminAuth;
const audit = createAuditLog({ database, FieldValue, logger });
const auditReq = (req, entry) => audit.record({ actor: actorFromRequest(req), ...entry });
const carTitle = (car = {}) => [car.year, car.make, car.model].filter(Boolean).join(" ") || "Vehicle";
const auditListing = (req, action, summary, id, car, details = {}) => auditReq(req, { action, category: "listing", target: { type: "listing", id, label: carTitle(car) }, summary, details: { ownerId: car?.ownerId || car?.dealerId || "", ...details } });

function serializeDate(value) {
  return value?.toDate?.().toISOString?.() || value || null;
}

function toMillis(value) {
  if (!value) return 0;
  if (typeof value.toMillis === "function") return value.toMillis();
  return new Date(value).getTime();
}

async function lookupPostcode(postcode) {
  const normalized = normalizeUkPostcode(postcode);

  if (!isValidUkPostcode(normalized)) {
    return null;
  }

  try {
    const response = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(normalized)}`);
    if (!response.ok) {
      return null;
    }

    const payload = await response.json();
    const result = payload?.result;
    if (!result || typeof result.latitude !== "number" || typeof result.longitude !== "number") {
      return null;
    }

    return {
      postcode: result.postcode || normalized,
      geo: {
        lat: result.latitude,
        lng: result.longitude,
      },
    };
  } catch (error) {
    logger.warn("Postcode lookup failed", error);
    return null;
  }
}

function toRadians(value) {
  return value * Math.PI / 180;
}

function calculateDistanceMiles(from, to) {
  const earthRadiusMiles = 3958.8;
  const dLat = toRadians(to.lat - from.lat);
  const dLng = toRadians(to.lng - from.lng);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(earthRadiusMiles * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

async function buildSellerLocationPatch(sellerPostcode) {
  if (!sellerPostcode) return {};
  const lookup = await lookupPostcode(sellerPostcode);
  if (!lookup) {
    throw new Error("Enter a valid UK seller postcode.");
  }

  return {
    sellerPostcode: lookup.postcode,
    sellerGeo: lookup.geo,
  };
}


function serializeCar(docOrSnapshot) {
  const data = typeof docOrSnapshot.data === "function" ? docOrSnapshot.data() : docOrSnapshot;
  const id = docOrSnapshot.id || data.id;

  return {
    id,
    ...data,
    createdAt: serializeDate(data.createdAt),
    updatedAt: serializeDate(data.updatedAt),
    publishedAt: serializeDate(data.publishedAt),
  };
}


function serializeEnquiry(docOrSnapshot) {
  const data = typeof docOrSnapshot.data === "function" ? docOrSnapshot.data() : docOrSnapshot;
  const id = docOrSnapshot.id || data.id;

  return {
    id,
    ...data,
    createdAt: serializeDate(data.createdAt),
    updatedAt: serializeDate(data.updatedAt),
  };
}

function serializeUser(docOrSnapshot) {
  const data = typeof docOrSnapshot.data === "function" ? docOrSnapshot.data() : docOrSnapshot;
  const id = docOrSnapshot.id || data.uid || data.id;

  return {
    id,
    uid: data.uid || id,
    email: data.email || "",
    displayName: data.displayName || data.email || "MintMotor user",
    phone: data.phone || "",
    role: data.role || (data.isAdmin ? USER_ROLES.ADMIN : USER_ROLES.USER),
    isAdmin: data.isAdmin === true || data.role === USER_ROLES.ADMIN,
    createdAt: serializeDate(data.createdAt),
    updatedAt: serializeDate(data.updatedAt),
  };
}

function applyCarFilters(cars, query) {
  let results = [...cars];
  const text = String(query.q || query.search || "").trim().toLowerCase();

  if (query.make) results = results.filter((car) => String(car.make).toLowerCase() === String(query.make).toLowerCase());
  if (query.body) results = results.filter((car) => String(car.bodyType).toLowerCase() === String(query.body).toLowerCase());
  if (query.fuel) {
    results = results.filter((car) => String(car.fuelType).toLowerCase() === String(query.fuel).toLowerCase());
  }
  if (query.transmission) results = results.filter((car) => String(car.transmission).toLowerCase() === String(query.transmission).toLowerCase());
  if (query.featured === "true") results = results.filter((car) => car.isFeatured);
  if (query.condition === "new" || query.isNew === "true") results = results.filter((car) => car.isNew === true);
  if (query.condition === "used" || query.isNew === "false") results = results.filter((car) => car.isNew !== true);
  if (query.model) results = results.filter((car) => String(car.model).toLowerCase() === String(query.model).toLowerCase());
  if (query.minYear) results = results.filter((car) => Number(car.year) >= Number(query.minYear));
  if (query.maxYear) results = results.filter((car) => Number(car.year) <= Number(query.maxYear));
  if (query.maxMileage) results = results.filter((car) => Number(car.mileage) <= Number(query.maxMileage));
  if (query.minPrice) results = results.filter((car) => Number(car.price) >= Number(query.minPrice));
  if (query.maxPrice) results = results.filter((car) => Number(car.price) <= Number(query.maxPrice));
  if (text) {
    results = results.filter((car) => {
      const haystack = [car.make, car.model, car.variant, car.description, car.location].join(" ").toLowerCase();
      return haystack.includes(text);
    });
  }

  switch (query.sort) {
    case "price-asc":
      results.sort((a, b) => Number(a.price) - Number(b.price));
      break;
    case "price-desc":
      results.sort((a, b) => Number(b.price) - Number(a.price));
      break;
    case "mileage-asc":
      results.sort((a, b) => Number(a.mileage) - Number(b.mileage));
      break;
    case "year-desc":
      results.sort((a, b) => Number(b.year) - Number(a.year));
      break;
    default:
      results.sort((a, b) => toMillis(b.publishedAt || b.createdAt) - toMillis(a.publishedAt || a.createdAt));
  }

  const limit = Math.min(Number(query.limit) || 60, 100);
  return results.slice(0, limit);
}

function applyAdminCarFilters(cars, query) {
  let results = [...cars];
  const text = String(query.q || query.search || "").trim().toLowerCase();

  if (query.status) results = results.filter((car) => car.status === query.status);
  if (query.kind) results = results.filter((car) => listingKind(car) === query.kind);
  if (query.moderation) results = results.filter((car) => (car.moderationStatus || "ok") === query.moderation);
  if (query.featured === "true") results = results.filter((car) => car.isFeatured === true);
  if (query.owner) results = results.filter((car) => car.ownerId === query.owner || car.dealerId === query.owner);
  if (query.minPrice) results = results.filter((car) => Number(car.price) >= Number(query.minPrice));
  if (query.maxPrice) results = results.filter((car) => Number(car.price) <= Number(query.maxPrice));
  if (query.from) results = results.filter((car) => toMillis(car.createdAt) >= Date.parse(query.from));
  if (query.to) results = results.filter((car) => toMillis(car.createdAt) <= Date.parse(query.to) + 86_399_999);

  if (text) {
    results = results.filter((car) => {
      const haystack = [car.make, car.model, car.variant, car.registrationNumber, car.location, car.ownerEmail, car.contactEmail, car.contactName, car.ownerLabel].join(" ").toLowerCase();
      return haystack.includes(text);
    });
  }

  results.sort((a, b) => toMillis(b.updatedAt || b.createdAt) - toMillis(a.updatedAt || a.createdAt));

  const limit = Math.min(Number(query.limit) || 200, 500);
  return results.slice(0, limit);
}

async function ensureUserProfile(user, payload = {}) {
  const userRef = database.collection("users").doc(user.uid);
  const snapshot = await userRef.get();
  const now = FieldValue.serverTimestamp();

  const profile = {
    uid: user.uid,
    email: user.email || payload.email || "",
    displayName: payload.displayName || user.name || user.email || "MintMotor Seller",
    phone: payload.phone || "",
    updatedAt: now,
  };

  if (!snapshot.exists) {
    profile.createdAt = now;
    profile.role = USER_ROLES.USER;
    profile.isAdmin = false;
  }

  await userRef.set(profile, { merge: true });
  if (!snapshot.exists) await audit.record({ action: "account.register", category: "account", actor: { type: "user", uid: user.uid, email: profile.email }, target: { type: "user", id: user.uid, label: profile.email || user.uid }, summary: "New account registered" });
  return profile;
}


function serializeSubscription(profile = {}) {
  const currentPeriodEnd = serializeDate(profile.subscriptionCurrentPeriodEnd);
  const active = hasActiveSubscription(profile);

  return {
    active,
    status: profile.subscriptionStatus || "inactive",
    currentPeriodEnd,
    stripeCustomerId: profile.stripeCustomerId || "",
    cancelAtPeriodEnd: profile.subscriptionCancelAtPeriodEnd === true,
  };
}

function isDealerOwnedCar(car = {}) {
  return car.sellerType === "dealer" || car.ownerType === "dealer";
}

const requireAccountActive = createRequireAccountActive({ database, logger });

function serializeDealerCar(docOrSnapshot, privateData = {}) {
  return {
    ...serializeCar(docOrSnapshot),
    tradePrice: privateData.tradePrice ?? null,
    dealerNotes: privateData.dealerNotes || "",
  };
}

function dealerPrivateRef(carId) {
  return database.collection("dealerCarPrivate").doc(carId);
}

const dealerLifecycleDependencies = {
  admin,
  database,
  FieldValue,
  storageStatusDatabase,
  USER_ROLES,
  DEALER_STATUS,
  logger,
  getFrontendUrl: () => (process.env.DEALER_ACTIVATION_CONTINUE_URL || `${dealershipUrl()}/login`).replace(/\/$/, ""),
  sendActivationEmail: (input) => sendDealerActivationEmail(input, { apiKey: process.env.RESEND_API_KEY, from: process.env.RESEND_FROM_EMAIL }),
};
const approveDealer = (input) => approveDealerLifecycle(input, dealerLifecycleDependencies);
const resendDealerActivation = (uid) => resendDealerActivationLifecycle(uid, dealerLifecycleDependencies);
const requireDealer = createRequireDealer({ admin, database, storageStatusDatabase, USER_ROLES, DEALER_STATUS, logger });

async function getUserProfile(uid) {
  const snapshot = await database.collection("users").doc(uid).get();
  return snapshot.exists ? snapshot.data() : {};
}

async function syncVerificationProfile(user) {
  const userRecord = await admin.auth().getUser(user.uid);
  const patch = {
    emailVerified: Boolean(userRecord.emailVerified),
    phoneVerified: Boolean(userRecord.phoneNumber),
    verifiedPhone: userRecord.phoneNumber || "",
    updatedAt: FieldValue.serverTimestamp(),
  };

  await database.collection("users").doc(user.uid).set(patch, { merge: true });
  const profile = await getUserProfile(user.uid);
  return { ...profile, ...patch };
}

async function getOrCreateStripeCustomer(user, profile = {}, stripe) {
  if (!stripe) throw new Error("Stripe is not configured.");
  if (profile.stripeCustomerId) return profile.stripeCustomerId;

  const customer = await stripe.customers.create({
    email: user.email || profile.email || undefined,
    name: profile.displayName || user.name || undefined,
    metadata: { firebaseUid: user.uid },
  });

  await database.collection("users").doc(user.uid).set({
    stripeCustomerId: customer.id,
    updatedAt: FieldValue.serverTimestamp(),
  }, { merge: true });

  return customer.id;
}

async function updateSubscriptionFromStripe(subscription, userIdFromMetadata = "", stripe) {
  const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer?.id;
  let uid = userIdFromMetadata || subscription.metadata?.firebaseUid || "";

  if (!uid && customerId) {
    const snapshot = await database.collection("users").where("stripeCustomerId", "==", customerId).limit(1).get();
    uid = snapshot.docs[0]?.id || "";
  }

  if (!uid) return;
  const previousProfile = await getUserProfile(uid);
  if (await cancelDeletedAccountSubscription({ database, uid, subscription, stripe, timestamp: FieldValue.serverTimestamp(), role: "seller" })) {
    logger.info("Ignored Stripe subscription event for a deleted seller account", { uid, subscriptionId: subscription.id });
    return;
  }

  const item = subscription.items?.data?.[0];
  const periodEndSeconds = item?.current_period_end || subscription.current_period_end;
  await database.collection("users").doc(uid).set({
    stripeCustomerId: customerId || "",
    stripeSubscriptionId: subscription.id,
    subscriptionStatus: subscription.status,
    subscriptionCurrentPeriodEnd: periodEndSeconds
      ? Timestamp.fromMillis(periodEndSeconds * 1000)
      : null,
    updatedAt: FieldValue.serverTimestamp(),
  }, { merge: true });

  if (!hasActiveSubscription({
    subscriptionStatus: subscription.status,
    subscriptionCurrentPeriodEnd: periodEndSeconds ? Timestamp.fromMillis(periodEndSeconds * 1000) : null,
  })) {
    await unpublishPublicListingsAfterAccessEnds({ database, userId: uid, timestamp: FieldValue.serverTimestamp(), onUnpublished: syncSellerStorageStatus });
  }
  if (previousProfile.subscriptionStatus !== subscription.status) {
    await audit.record({ action: "subscription.update", category: "subscription", actor: { type: "system" }, target: { type: "user", id: uid, label: previousProfile.email || uid }, summary: `${previousProfile.email || "A seller"}'s seller subscription is now ${subscription.status}`, details: { ownerId: uid, before: { status: previousProfile.subscriptionStatus || "none" }, after: { status: subscription.status } } });
  }
}

async function notifyDealerPlanActivated(dealerId, subscription, tier) {
  if (!tier || !["active", "trialing"].includes(subscription.status)) return;
  const dealerRef = database.collection("dealers").doc(dealerId);
  const dealerSnapshot = await dealerRef.get();
  const dealer = dealerSnapshot.exists ? dealerSnapshot.data() : {};
  if (!dealer.email) return;

  const notificationRef = database.collection("dealerSubscriptionNotifications").doc(subscription.id);
  const shouldSend = await database.runTransaction(async (transaction) => {
    const notification = await transaction.get(notificationRef);
    if (notification.exists && notification.data().status !== "failed") return false;
    transaction.set(notificationRef, {
      dealerId,
      tierKey: tier.key,
      status: "sending",
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    return true;
  });
  if (!shouldSend) return;

  try {
    const periodEnd = subscription.current_period_end || subscription.items?.data?.[0]?.current_period_end;
    await sendDealerPlanActivatedEmail({
      to: dealer.email,
      businessName: dealer.businessName,
      tierName: tier.name,
      monthlyPricePence: tier.monthlyPricePence,
      activeLimit: tier.activeLimit,
      featuredLimit: tier.featuredLimit,
      currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    }, { apiKey: process.env.RESEND_API_KEY, from: process.env.RESEND_FROM_EMAIL });
    await notificationRef.set({ status: "sent", sentAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  } catch (error) {
    await notificationRef.set({ status: "failed", lastError: String(error.message || "Email delivery failed.").slice(0, 300), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    logger.warn("Dealer plan activation email failed", { dealerId, subscriptionId: subscription.id, error });
  }
}

async function updateDealerSubscriptionFromStripe(subscription, dealerIdFromMetadata = "", stripe, tierKeyFromMetadata = "") {
  const dealerId = dealerIdFromMetadata || subscription.metadata?.firebaseUid || "";
  const tierKey = subscription.metadata?.dealerTierKey || tierKeyFromMetadata;
  const tier = (await getEffectiveTiers(database))[tierKey];
  if (!dealerId || !tier) return;
  const previousDealer = (await database.collection("dealers").doc(dealerId).get()).data() || {};
  if (await cancelDeletedAccountSubscription({ database, uid: dealerId, subscription, stripe, timestamp: FieldValue.serverTimestamp(), role: "dealer" })) {
    logger.info("Ignored Stripe subscription event for a deleted dealer account", { uid: dealerId, subscriptionId: subscription.id });
    return;
  }
  await applyDealerSubscriptionLifecycle({
    database,
    dealerId,
    subscription,
    tier: { key: tierKey, ...tier },
    timestamp: FieldValue.serverTimestamp(),
  });
  if (previousDealer.dealerSubscriptionStatus !== subscription.status || previousDealer.dealerTierKey !== tierKey) {
    await audit.record({ action: "subscription.update", category: "subscription", actor: { type: "system" }, target: { type: "dealer", id: dealerId, label: previousDealer.businessName || dealerId }, summary: `${previousDealer.businessName || "A dealer"}'s ${tier.name} plan is now ${subscription.status}`, details: { ownerId: dealerId, before: { status: previousDealer.dealerSubscriptionStatus || "none", plan: previousDealer.dealerTierKey || "" }, after: { status: subscription.status, plan: tierKey } } });
  }
  await notifyDealerPlanActivated(dealerId, subscription, { key: tierKey, ...tier });
}

// Looks up who a Stripe customer is when an invoice carries no account metadata.
async function resolvePaymentCustomer(customerId) {
  const seller = await database.collection("users").where("stripeCustomerId", "==", customerId).limit(1).get();
  if (seller.docs[0]) return { accountType: "seller", accountId: seller.docs[0].id, label: seller.docs[0].data().email || seller.docs[0].id };
  const dealer = await database.collection("dealers").where("stripeDealerCustomerId", "==", customerId).limit(1).get();
  if (dealer.docs[0]) return { accountType: "dealer", accountId: dealer.docs[0].id, label: dealer.docs[0].data().businessName || dealer.docs[0].id };
  return null;
}

async function handleStripeEvent(event, stripe) {
  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    if (session.mode === "subscription" && session.subscription) {
      const subscription = await stripe.subscriptions.retrieve(session.subscription);
      if (session.metadata?.dealerTierKey) await updateDealerSubscriptionFromStripe(subscription, session.metadata?.firebaseUid || session.client_reference_id || "", stripe, session.metadata.dealerTierKey);
      else await updateSubscriptionFromStripe(subscription, session.metadata?.firebaseUid || session.client_reference_id || "", stripe);
    }
    return;
  }

  if (event.type === "invoice.paid" || event.type === "invoice.payment_failed") {
    const payment = await recordInvoiceEvent({ database, FieldValue, invoice: event.data.object, eventType: event.type, resolveCustomer: resolvePaymentCustomer });
    if (payment) await audit.record({ action: payment.status === "failed" ? "payment.failed" : "payment.received", category: "payment", actor: { type: "system" }, target: { type: payment.accountType === "dealer" ? "dealer" : "user", id: payment.accountId, label: payment.accountLabel || payment.accountId }, summary: payment.status === "failed" ? `A payment failed for ${payment.accountLabel || "an account"}` : `Payment received from ${payment.accountLabel || "an account"}`, details: { ownerId: payment.accountId, invoice: payment.invoiceNumber, amountPence: payment.amountPaidPence || payment.amountDuePence, plan: payment.tierKey } });
    return;
  }

  if (event.type === "charge.refunded") {
    await recordRefund({ database, FieldValue, charge: event.data.object });
    return;
  }

  if (["customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted"].includes(event.type)) {
    if (event.data.object.metadata?.dealerTierKey) await updateDealerSubscriptionFromStripe(event.data.object, "", stripe);
    else await updateSubscriptionFromStripe(event.data.object, "", stripe);
  }
}

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "mintmotor-api" });
});

app.post("/vehicle-lookup", requireAuth, async (req, res) => {
  try {
    const registrationNumber = String(req.body.registrationNumber || "");
    const mileage = Number(req.body.mileage);

    if (!registrationNumber.trim()) {
      res.status(400).json({ error: "Registration number is required." });
      return;
    }
    if (!Number.isFinite(mileage) || mileage < 0) {
      res.status(400).json({ error: "Enter a valid mileage." });
      return;
    }

    const vehicle = await lookupVehicle({ registrationNumber, mileage });
    res.json({ vehicle: safeVehicleLookup(vehicle) });
  } catch (error) {
    logger.error("Vehicle lookup failed", error);
    if (error instanceof VehicleLookupError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    res.status(500).json({ error: "Unable to look up vehicle details." });
  }
});


app.post("/vehicle-checks", requireAuth, rejectDealerAccount, requireAccountActive, async (req, res) => {
  try {
    const registrationNumber = String(req.body.registrationNumber || "");
    if (!registrationNumber.trim()) {
      res.status(400).json({ error: "Registration number is required." });
      return;
    }

    const report = await vehicleCheckStore.create(req.user.uid, registrationNumber);
    res.status(201).json({ report });
  } catch (error) {
    logger.error("Vehicle check failed", error);
    if (error instanceof VehicleLookupError) {
      res.status(error.statusCode === 404 ? 404 : 502).json({ error: error.message });
      return;
    }
    res.status(502).json({ error: "Unable to create a live vehicle check report." });
  }
});

app.get("/vehicle-checks", requireAuth, rejectDealerAccount, async (req, res) => {
  try {
    const reports = await vehicleCheckStore.list(req.user.uid);
    res.json({ reports });
  } catch (error) {
    logger.error("Unable to list vehicle checks", error);
    res.status(500).json({ error: "Unable to load vehicle check reports." });
  }
});

app.get("/vehicle-checks/:reportId", requireAuth, rejectDealerAccount, async (req, res) => {
  try {
    const report = await vehicleCheckStore.get(req.user.uid, req.params.reportId);
    if (!report) {
      res.status(404).json({ error: "Vehicle check report not found." });
      return;
    }
    res.json({ report });
  } catch (error) {
    logger.error("Unable to load vehicle check", error);
    res.status(500).json({ error: "Unable to load vehicle check report." });
  }
});
app.get("/me/subscription", requireAuth, rejectDealerAccount, async (req, res) => {
  try {
    const profile = await getUserProfile(req.user.uid);
    res.json({ subscription: serializeSubscription(profile) });
  } catch (error) {
    logger.error("Failed to load subscription", error);
    res.status(500).json({ error: "Unable to load subscription status." });
  }
});

app.post("/billing/customer-portal", requireAuth, rejectDealerAccount, requireAccountActive, async (req, res) => {
  try {
    const stripe = getStripeClient();
    if (!stripe) return res.status(503).json({ error: "Stripe billing is not configured." });
    const profile = await getUserProfile(req.user.uid);
    const frontendUrl = (process.env.FRONTEND_URL || req.get("origin") || "http://localhost:5173").replace(/\/$/, "");
    const session = await createCustomerPortalSession({ stripe, customerId: profile.stripeCustomerId, returnUrl: `${frontendUrl}/my-listings` });
    return res.json({ url: session.url });
  } catch (error) {
    const status = /no Stripe customer/i.test(error.message) ? 409 : 500;
    logger.error("Failed to create seller Customer Portal session", error);
    return res.status(status).json({ error: status === 409 ? "No subscription is available to manage yet." : "Unable to open subscription management." });
  }
});

app.post("/me/verification-sync", requireAuth, requireAccountActive, async (req, res) => {
  try {
    await ensureUserProfile(req.user, {});
    const profile = await syncVerificationProfile(req.user);
    res.json({ profile: serializeUser({ id: req.user.uid, ...profile }) });
  } catch (error) {
    logger.error("Failed to sync verification profile", error);
    res.status(500).json({ error: "Unable to sync verification status." });
  }
});

app.post("/billing/checkout-session", requireAuth, rejectDealerAccount, requireAccountActive, async (req, res) => {
  try {
    const draftId = String(req.body?.draftId || "").trim();
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(draftId)) return res.status(400).json({ error: "A valid draft listing is required." });
    const draftSnapshot = await database.collection("cars").doc(draftId).get();
    if (!draftSnapshot.exists || draftSnapshot.data().ownerId !== req.user.uid) return res.status(404).json({ error: "Draft listing not found." });
    if (draftSnapshot.data().listingPlan !== "public-subscription") return res.status(409).json({ error: "Choose the public marketplace option before starting a subscription." });

    const acknowledgement = validateSubscriptionAcknowledgement(req.body);
    if (acknowledgement.errors) return res.status(400).json({ errors: acknowledgement.errors });
    const stripe = getStripeClient();
    const missingStripeConfig = getMissingStripeBillingConfig(stripe);
    if (missingStripeConfig.length) {
      res.status(503).json({
        error: `Stripe billing is not configured. Missing: ${missingStripeConfig.join(", ")}.`, 
        missing: missingStripeConfig,
      });
      return;
    }

    await validateRecurringPrice({ stripe, priceId: process.env.STRIPE_SELLER_PRICE_ID, expectedAmount: 1000 });
    await ensureUserProfile(req.user, {});
    const profile = await getUserProfile(req.user.uid);
    if (hasActiveSubscription(profile)) return res.status(409).json({ error: "Your seller subscription is already active. Publish this draft from your account instead." });
    const customerId = await getOrCreateStripeCustomer(req.user, profile, stripe);
    const frontendUrl = (process.env.FRONTEND_URL || req.get("origin") || "http://localhost:5173").replace(/\/$/, "");
    const checkoutUrls = buildSellerCheckoutUrls({ frontendUrl, draftId });
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      managed_payments: { enabled: false },
      customer: customerId,
      client_reference_id: req.user.uid,
      line_items: [{ price: process.env.STRIPE_SELLER_PRICE_ID, quantity: 1 }],
      success_url: checkoutUrls.successUrl,
      cancel_url: checkoutUrls.cancelUrl,
      subscription_data: { metadata: { firebaseUid: req.user.uid, legalPolicyVersion: LEGAL_POLICY_VERSION, immediateServiceAcknowledged: "true" } },
      metadata: { firebaseUid: req.user.uid, draftId, legalPolicyVersion: LEGAL_POLICY_VERSION, immediateServiceAcknowledged: "true" },
      allow_promotion_codes: true,
    });

    try {
      await database.collection("subscriptionAcceptances").doc(session.id).set({
        ...buildSubscriptionAcceptance({ accountType: "seller", userId: req.user.uid, checkoutSessionId: session.id }),
        createdAt: FieldValue.serverTimestamp(),
      });
    } catch (auditError) {
      logger.error("Failed to record seller subscription acceptance", auditError);
    }

    res.json({ url: session.url });
  } catch (error) {
    logger.error("Failed to create Stripe checkout session", error);
    res.status(error.code === "STRIPE_PRICE_CONFIGURATION" ? 503 : 500).json({ error: error.code === "STRIPE_PRICE_CONFIGURATION" ? "Stripe billing is not configured for this subscription yet." : "Unable to start Stripe Checkout." });
  }
});

async function isMainSiteAccountEmail(email) {
  try {
    const user = await admin.auth().getUserByEmail(email);
    return user.customClaims?.role !== USER_ROLES.DEALER;
  } catch (error) {
    if (error.code === "auth/user-not-found") return false;
    throw error;
  }
}

app.post("/dealer-applications", async (req, res) => {
  try {
    const { application, errors } = validateDealerApplication(req.body);
    if (errors.length) return res.status(400).json({ errors });
    if (await isMainSiteAccountEmail(application.email)) return res.status(409).json({ code: "EMAIL_IN_USE_MAIN", error: "This email already has a Mint Motor buyer or seller account. Apply with a separate business email." });
    const lockRef = database.collection("dealerApplicationLocks").doc(normalizedEmailHash(application.email));
    const applicationRef = database.collection("dealerApplications").doc();
    await database.runTransaction(async (transaction) => {
      const lock = await transaction.get(lockRef);
      if (lock.exists) throw Object.assign(new Error("An application already exists for this email."), { statusCode: 409 });
      transaction.create(lockRef, { email: application.email, applicationId: applicationRef.id, createdAt: FieldValue.serverTimestamp() });
      transaction.create(applicationRef, { ...application, status: DEALER_APPLICATION_STATUS.SUBMITTED, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    });
    await audit.record({ action: "dealer.application.submit", category: "dealer", actor: { type: "system" }, target: { type: "application", id: applicationRef.id, label: application.businessName }, summary: `${application.businessName} applied to join as a dealer`, details: { email: application.email, dealerType: application.dealerType } });
    return res.status(201).json({ application: serializeDealerApplication(await applicationRef.get()) });
  } catch (error) {
    logger.warn("Dealer application submission failed", error);
    return res.status(error.statusCode || 500).json({ error: error.statusCode ? error.message : "Unable to submit dealer application." });
  }
});

function serializeAdminDealerApplication(snapshot) {
  const data = snapshot.data();
  return { ...serializeDealerApplication(snapshot), reviewedAt: serializeDate(data.reviewedAt), reviewedBy: data.reviewedBy || "", decisionNote: data.decisionNote || "" };
}

app.get("/admin/dealer-applications", requirePermission("dealers.read"), async (_req, res) => {
  try {
    const snapshot = await database.collection("dealerApplications").orderBy("createdAt", "desc").get();
    res.json({ applications: snapshot.docs.map(serializeAdminDealerApplication) });
  } catch (error) {
    logger.error("Failed to list dealer applications", error);
    res.status(500).json({ error: "Unable to load dealer applications." });
  }
});

app.get("/admin/dealers", requirePermission("dealers.read"), async (_req, res) => {
  try {
    const [snapshot, cars] = await Promise.all([database.collection("dealers").orderBy("updatedAt", "desc").get(), database.collection("cars").get()]);
    const counts = new Map();
    for (const doc of cars.docs) {
      const car = doc.data();
      if (car.dealerId && (car.status === "active" || car.status === "published")) counts.set(car.dealerId, (counts.get(car.dealerId) || 0) + 1);
    }
    res.json({ dealers: snapshot.docs.map((doc) => ({ ...serializeAdminDealer(doc), activeStockCount: counts.get(doc.id) || 0 })) });
  } catch (error) {
    logger.error("Failed to list dealers", error);
    res.status(500).json({ error: "Unable to load dealers." });
  }
});

app.get("/admin/dealers/:uid/cars", requirePermission("dealers.read"), async (req, res) => {
  try {
    const dealer = await database.collection("dealers").doc(req.params.uid).get();
    if (!dealer.exists) return res.status(404).json({ error: "Dealer not found." });
    const snapshot = await database.collection("cars").where("dealerId", "==", req.params.uid).get();
    const cars = await Promise.all(snapshot.docs.map(async (doc) => {
      const privateData = await dealerPrivateRef(doc.id).get();
      return serializeDealerCar(doc, privateData.exists ? privateData.data() : {});
    }));
    return res.json({ cars });
  } catch (error) {
    logger.error("Failed to load dealer inventory", error);
    return res.status(500).json({ error: "Unable to load dealer inventory." });
  }
});

app.get("/admin/dealers/:uid", requirePermission("dealers.read"), async (req, res) => {
  try {
    const snapshot = await database.collection("dealers").doc(req.params.uid).get();
    if (!snapshot.exists) return res.status(404).json({ error: "Dealer not found." });
    const data = snapshot.data();
    const [application, user] = await Promise.all([
      data.applicationId ? database.collection("dealerApplications").doc(data.applicationId).get() : null,
      admin.auth().getUser(req.params.uid).catch((error) => { logger.warn("Dealer auth metadata unavailable", error); return null; }),
    ]);
    return res.json({ dealer: { ...serializeAdminDealer(snapshot), emailVerified: user ? user.emailVerified === true : null, lastSignInAt: user?.metadata?.lastSignInTime || null }, application: application?.exists ? serializeAdminDealerApplication(application) : null });
  } catch (error) {
    logger.error("Failed to load dealer details", error);
    return res.status(500).json({ error: "Unable to load dealer details." });
  }
});

app.get("/admin/dealer-applications/:id", requirePermission("dealers.read"), async (req, res) => {
  const snapshot = await database.collection("dealerApplications").doc(req.params.id).get();
  if (!snapshot.exists) return res.status(404).json({ error: "Dealer application not found." });
  return res.json({ application: { ...serializeDealerApplication(snapshot), decisionNote: snapshot.data().decisionNote || "" } });
});

app.patch("/admin/dealer-applications/:id", requirePermission("dealers.manage"), async (req, res) => {
  try {
    const ref = database.collection("dealerApplications").doc(req.params.id);
    const snapshot = await ref.get();
    if (!snapshot.exists) return res.status(404).json({ error: "Dealer application not found." });
    const current = snapshot.data();
    const status = String(req.body?.status || "");
    if (!canTransitionApplication(current.status, status)) return res.status(409).json({ error: "That application status change is not allowed." });
    const patch = { status, reviewedBy: req.user.uid, reviewedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() };
    if (status === DEALER_APPLICATION_STATUS.REJECTED) {
      patch.decisionNote = String(req.body?.decisionNote || "").trim().slice(0, 1000);
      await database.runTransaction(async (transaction) => {
        transaction.update(ref, patch);
        transaction.delete(database.collection("dealerApplicationLocks").doc(normalizedEmailHash(current.email)));
      });
    } else {
      await ref.update(patch);
    }
    await auditReq(req, { action: `dealer.application.${status}`, category: "dealer", target: { type: "application", id: req.params.id, label: current.businessName || current.email }, summary: `Marked ${current.businessName || "an"} application as ${status.replace("_", " ")}`, details: { before: current.status, after: status, note: patch.decisionNote } });
    res.json({ application: serializeDealerApplication(await ref.get()) });
  } catch (error) {
    logger.error("Failed to update dealer application", error);
    res.status(500).json({ error: "Unable to update dealer application." });
  }
});

app.post("/admin/dealer-applications/:id/approve", requirePermission("dealers.manage"), async (req, res) => {
  try {
    const dealer = await approveDealer({ applicationId: req.params.id, adminUid: req.user.uid });
    await auditReq(req, { action: "dealer.approve", category: "dealer", target: { type: "dealer", id: dealer.authUid || req.params.id, label: dealer.businessName }, summary: `Approved ${dealer.businessName || "a dealer"}`, details: { applicationId: req.params.id } });
    res.json({ dealer: serializeAdminDealer(dealer) });
  } catch (error) {
    logger.error("Failed to approve dealer", error);
    res.status(error.statusCode || 500).json({ error: error.statusCode ? error.message : "Unable to approve dealer." });
  }
});

app.post("/admin/dealers/:uid/resend-activation", requirePermission("dealers.manage"), async (req, res) => {
  try {
    const resent = await resendDealerActivation(req.params.uid);
    await auditReq(req, { action: "dealer.resend_activation", category: "dealer", target: { type: "dealer", id: req.params.uid, label: resent.businessName }, summary: `Resent the activation email to ${resent.businessName || "a dealer"}` });
    res.json({ dealer: serializeAdminDealer(resent) });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || "Unable to resend activation email." });
  }
});

async function updateDealerStatus(req, res, dealerStatus) {
  const ref = database.collection("dealers").doc(req.params.uid);
  const snapshot = await ref.get();
  if (!snapshot.exists) return res.status(404).json({ error: "Dealer not found." });
  const patch = dealerStatus === DEALER_STATUS.SUSPENDED
    ? { dealerStatus, suspendedBy: req.user.uid, suspendedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() }
    : { dealerStatus, reactivatedBy: req.user.uid, reactivatedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() };
  const mirrorRef = storageStatusDatabase.collection("storageDealerStatus").doc(req.params.uid);
  if (dealerStatus === DEALER_STATUS.SUSPENDED) {
    await mirrorRef.set({ dealerStatus, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    await ref.set(patch, { merge: true });
  } else {
    await ref.set(patch, { merge: true });
    await mirrorRef.set({ dealerStatus, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  }
  // Suspended dealers' cars leave both sites right away, and return when the dealer is reactivated.
  const affected = await setOwnerSuspensionHide({ database, FieldValue, ownerField: "dealerId", ownerId: req.params.uid, actorUid: req.user.uid, hide: dealerStatus === DEALER_STATUS.SUSPENDED });
  const current = snapshot.data();
  await auditReq(req, { action: dealerStatus === DEALER_STATUS.SUSPENDED ? "dealer.suspend" : "dealer.reactivate", category: "dealer", target: { type: "dealer", id: req.params.uid, label: current.businessName }, summary: dealerStatus === DEALER_STATUS.SUSPENDED ? `Suspended ${current.businessName || "a dealer"}` : `Reactivated ${current.businessName || "a dealer"}`, details: { before: current.dealerStatus, after: dealerStatus, listingsAffected: affected } });
  return res.json({ dealer: serializeAdminDealer(await ref.get()) });
}
app.post("/admin/dealers/:uid/suspend", requirePermission("dealers.manage"), requireConfirmation, (req, res) => updateDealerStatus(req, res, DEALER_STATUS.SUSPENDED));
app.post("/admin/dealers/:uid/reactivate", requirePermission("dealers.manage"), (req, res) => updateDealerStatus(req, res, DEALER_STATUS.APPROVED));

app.get("/dealer/me", requireDealer, async (req, res) => {
  const user = await admin.auth().getUser(req.dealer.id);
  res.json({ dealer: serializeDealer({ ...req.dealer, emailVerified: user.emailVerified === true }) });
});

// Marketing data for the signed-out Dealer site: plan names, prices and limits only.
app.get("/dealer-plans", async (_req, res) => {
  res.json({ tiers: publicDealerTiers(await getEffectiveTiers(database)) });
});

// Public dealership pages on the main site: approved dealers and the stock they have live.
function isLiveDealerStock(car) {
  return (car.status === LISTING_STATUS.PUBLISHED || car.status === DEALER_LISTING_STATUS.ACTIVE) && isPublicMarketplaceCar(car);
}

app.get("/dealers", async (_req, res) => {
  try {
    const [dealersSnapshot, carsSnapshot] = await Promise.all([
      database.collection("dealers").where("dealerStatus", "==", DEALER_STATUS.APPROVED).get(),
      database.collection("cars").where("status", "in", [LISTING_STATUS.PUBLISHED, DEALER_LISTING_STATUS.ACTIVE]).get(),
    ]);
    const stock = new Map();
    for (const doc of carsSnapshot.docs) {
      const car = serializeCar(doc);
      if (!car.dealerId || !isLiveDealerStock(car)) continue;
      const entry = stock.get(car.dealerId) || { count: 0, makes: new Set(), cover: null, minPrice: Infinity };
      entry.count += 1;
      if (car.make) entry.makes.add(car.make);
      if (Number(car.price) > 0) entry.minPrice = Math.min(entry.minPrice, Number(car.price));
      if (!entry.cover && car.images?.[0]) entry.cover = { carId: car.id, image: car.images[0] };
      stock.set(car.dealerId, entry);
    }
    const dealers = dealersSnapshot.docs
      .filter((doc) => stock.has(doc.id))
      .map((doc) => {
        const entry = stock.get(doc.id);
        return { ...serializePublicDealer(doc), stockCount: entry.count, makes: [...entry.makes].sort().slice(0, 6), cover: entry.cover, fromPrice: Number.isFinite(entry.minPrice) ? entry.minPrice : null };
      })
      .sort((a, b) => b.stockCount - a.stockCount || a.businessName.localeCompare(b.businessName));
    res.json({ dealers });
  } catch (error) {
    logger.error("Failed to list dealerships", error);
    res.status(500).json({ error: "Unable to load dealerships." });
  }
});

app.get("/dealers/:id", async (req, res) => {
  try {
    const snapshot = await database.collection("dealers").doc(req.params.id).get();
    if (!snapshot.exists || snapshot.data().dealerStatus !== DEALER_STATUS.APPROVED) return res.status(404).json({ error: "Dealership not found." });
    const carsSnapshot = await database.collection("cars").where("dealerId", "==", req.params.id).get();
    const cars = carsSnapshot.docs.map(serializeCar).filter(isLiveDealerStock).map(publicCar).map(publicDealerCar);
    res.json({ dealer: { ...serializePublicDealer(snapshot), stockCount: cars.length }, cars: applyCarFilters(cars, { sort: "newest", limit: 100 }) });
  } catch (error) {
    logger.error("Failed to load dealership", error);
    res.status(500).json({ error: "Unable to load this dealership." });
  }
});

app.get("/dealer/tiers", requireDealer, async (_req, res) => {
  res.json({ tiers: publicDealerTiers(await getEffectiveTiers(database)) });
});

app.get("/dealer/subscription", requireDealer, async (req, res) => {
  const dealer = req.dealer || {};
  const tier = (await getEffectiveTiers(database))[dealer.dealerTierKey] || null;
  res.json({ subscription: {
    status: dealer.dealerSubscriptionStatus || "inactive",
    tierKey: dealer.dealerTierKey || "",
    tierName: tier?.name || "No active plan",
    activeLimit: dealer.dealerActiveListingLimit ?? tier?.activeLimit ?? 0,
    featuredLimit: dealer.dealerFeaturedListingLimit ?? tier?.featuredLimit ?? 0,
    currentPeriodEnd: serializeDate(dealer.dealerSubscriptionCurrentPeriodEnd),
  } });
});

app.post("/dealer/billing/customer-portal", requireDealer, requireAccountActive, async (req, res) => {
  try {
    const stripe = getStripeClient();
    if (!stripe) return res.status(503).json({ error: "Stripe billing is not configured." });
    const frontendUrl = (process.env.FRONTEND_URL || req.get("origin") || "https://mintmotor.web.app").replace(/\/$/, "");
    const session = await createCustomerPortalSession({ stripe, customerId: req.dealer.stripeDealerCustomerId, returnUrl: `${frontendUrl}/plans` });
    return res.json({ url: session.url });
  } catch (error) {
    const status = /no Stripe customer/i.test(error.message) ? 409 : 500;
    logger.error("Failed to create dealer Customer Portal session", error);
    return res.status(status).json({ error: status === 409 ? "No subscription is available to manage yet." : "Unable to open subscription management." });
  }
});

app.post("/dealer/billing/confirm-checkout", requireDealer, requireAccountActive, async (req, res) => {
  const sessionId = String(req.body?.sessionId || "").trim();
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return res.status(400).json({ error: "A valid Checkout session is required." });
  const stripe = getStripeClient();
  if (!stripe?.checkout?.sessions?.retrieve) return res.status(503).json({ error: "Stripe billing is not configured." });

  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const sessionDealerId = session.metadata?.firebaseUid || session.client_reference_id || "";
    if (sessionDealerId !== req.dealer.id) return res.status(403).json({ error: "This Checkout session does not belong to this dealer." });
    if (session.mode !== "subscription" || !session.metadata?.dealerTierKey) return res.status(409).json({ error: "This Checkout session is not a Dealer Network plan." });
    if (session.status !== "complete" || !["paid", "no_payment_required"].includes(session.payment_status)) {
      return res.json({ confirmed: false, tierKey: session.metadata.dealerTierKey });
    }

    const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
    if (!subscriptionId) return res.status(409).json({ error: "The completed checkout has no subscription." });
    const subscription = typeof session.subscription === "object" && session.subscription
      ? session.subscription
      : await stripe.subscriptions.retrieve(subscriptionId);
    await updateDealerSubscriptionFromStripe(subscription, req.dealer.id, stripe, session.metadata.dealerTierKey);

    return res.json({ confirmed: true, status: subscription.status, tierKey: session.metadata.dealerTierKey });
  } catch (error) {
    logger.error("Failed to confirm dealer checkout", { dealerId: req.dealer.id, sessionId, error });
    return res.status(500).json({ error: "Unable to confirm your Dealer Network subscription." });
  }
});

app.post("/dealer/billing/checkout-session", requireDealer, requireAccountActive, async (req, res) => {
  const acknowledgement = validateSubscriptionAcknowledgement(req.body);
  if (acknowledgement.errors) return res.status(400).json({ errors: acknowledgement.errors });
  const stripe = getStripeClient();
  const tierKey = String(req.body?.tierKey || "");
  const tier = (await getEffectiveTiers(database))[tierKey];
  const priceId = tier?.priceId || (tier?.priceEnvKey ? process.env[tier.priceEnvKey] : "");
  if (!stripe) return res.status(503).json({ error: "Dealer billing is not configured." });
  if (!tier || !tier.selfService) return res.status(400).json({ error: "This dealer tier is available through the Mint Motor sales team." });
  if (tier.offered === false) return res.status(400).json({ error: "This plan is not currently available." });
  if (!priceId) return res.status(503).json({ error: "This dealer tier is not configured for checkout yet." });
  try {
    await validateRecurringPrice({ stripe, priceId, expectedAmount: tier.monthlyPricePence });
    const frontendUrl = dealershipUrl();
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      managed_payments: { enabled: false },
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${frontendUrl}/plans?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${frontendUrl}/plans?checkout=cancelled`,
      client_reference_id: req.dealer.id,
      metadata: { firebaseUid: req.dealer.id, dealerTierKey: tierKey, legalPolicyVersion: LEGAL_POLICY_VERSION, immediateServiceAcknowledged: "true" },
      subscription_data: { metadata: { firebaseUid: req.dealer.id, dealerTierKey: tierKey, legalPolicyVersion: LEGAL_POLICY_VERSION, immediateServiceAcknowledged: "true" } },
      integration_identifier: `mintmotor_dealer_${crypto.randomBytes(4).toString("hex")}`,
    });
    try {
      await database.collection("subscriptionAcceptances").doc(session.id).set({
        ...buildSubscriptionAcceptance({ accountType: "dealer", userId: req.dealer.id, checkoutSessionId: session.id, dealerTierKey: tierKey }),
        createdAt: FieldValue.serverTimestamp(),
      });
    } catch (auditError) {
      logger.error("Failed to record dealer subscription acceptance", auditError);
    }
    res.json({ url: session.url });
  } catch (error) {
    logger.error("Failed to create dealer checkout session", error);
    res.status(error.code === "STRIPE_PRICE_CONFIGURATION" ? 503 : 500).json({ error: error.code === "STRIPE_PRICE_CONFIGURATION" ? "Stripe billing is not configured for this subscription yet." : "Unable to start dealer checkout." });
  }
});

app.get("/cars", optionalAuth, async (req, res) => {
  try {
    const snapshot = await database.collection("cars")
      .where("status", "in", [LISTING_STATUS.PUBLISHED, DEALER_LISTING_STATUS.ACTIVE])
      .get();
    const cars = snapshot.docs.map(serializeCar).filter((car) => isPublicMarketplaceCar(car)).map(publicCar).map(publicDealerCar);
    res.json({ cars: applyCarFilters(cars, req.query) });
  } catch (error) {
    logger.error("Failed to list cars", error);
    res.status(500).json({ error: "Unable to load vehicles." });
  }
});

app.get("/cars/:id", optionalAuth, async (req, res) => {
  try {
    const snapshot = await database.collection("cars").doc(req.params.id).get();

    if (!snapshot.exists) {
      res.status(404).json({ error: "Vehicle not found." });
      return;
    }

    const car = serializeCar(snapshot);
    const isOwner = req.user?.uid && req.user.uid === car.ownerId;
    if (!isOwner && !isPublicMarketplaceCar(car)) {
      res.status(404).json({ error: "Vehicle not found." });
      return;
    }
    if (car.status !== LISTING_STATUS.PUBLISHED && car.status !== LISTING_STATUS.SOLD && car.status !== DEALER_LISTING_STATUS.ACTIVE && !isOwner) {
      res.status(404).json({ error: "Vehicle not found." });
      return;
    }

    res.json({ car: isOwner ? publicDealerCar(car) : publicDealerCar(publicCar(car)) });
  } catch (error) {
    logger.error("Failed to load car", error);
    res.status(500).json({ error: "Unable to load vehicle." });
  }
});

app.post("/cars", requireAuth, rejectDealerAccount, requireAccountActive, async (req, res) => {
  try {
    await ensureUserProfile(req.user, req.body.seller || {});
    const { listing, errors } = validateListingPayload(req.body, { partial: true });

    if (errors.length) {
      res.status(400).json({ errors });
      return;
    }

    let locationPatch = {};
    try {
      locationPatch = await buildSellerLocationPatch(listing.sellerPostcode);
    } catch (locationError) {
      res.status(400).json({ errors: [locationError.message] });
      return;
    }

    const now = FieldValue.serverTimestamp();
    const docRef = database.collection("cars").doc();
    const imageErrors = validatePrivateImageReferences(listing.images, req.user.uid, docRef.id);
    if (imageErrors.length) return res.status(400).json({ errors: imageErrors });
    await docRef.set({
      ...listing,
      vehicleHistoryVerified: false,
      ...locationPatch,
      ownerId: req.user.uid,
      ownerEmail: req.user.email || "",
      sellerType: "private",
      status: LISTING_STATUS.DRAFT,
      createdAt: now,
      updatedAt: now,
      ...sellerPlanPatch(listing.listingPlan),
    });

    const snapshot = await docRef.get();
    await syncSellerStorageStatus(docRef.id, snapshot.data());
    await auditListing(req, "listing.create", "Started a listing", docRef.id, snapshot.data(), { plan: snapshot.data().listingPlan });
    res.status(201).json({ car: serializeCar(snapshot) });
  } catch (error) {
    logger.error("Failed to create car", error);
    res.status(500).json({ error: "Unable to create listing." });
  }
});

app.patch("/cars/:id", requireAuth, rejectDealerAccount, requireAccountActive, async (req, res) => {
  try {
    const docRef = database.collection("cars").doc(req.params.id);
    const snapshot = await docRef.get();

    if (!snapshot.exists) {
      res.status(404).json({ error: "Listing not found." });
      return;
    }

    const current = snapshot.data();
    if (current.ownerId !== req.user.uid) {
      res.status(403).json({ error: "You can only edit your own listings." });
      return;
    }

    const { listing, errors } = validateListingPayload(req.body, { partial: true });
    if (errors.length) {
      res.status(400).json({ errors });
      return;
    }

    if (isDealerOwnedCar(current)) return res.status(403).json({ error: "Manage Dealer Network vehicles from your dealer inventory." });
    if (req.body.status !== undefined) return res.status(400).json({ error: "Use the publish or status action to change listing status." });
    const planPatch = req.body.listingPlan === undefined ? {} : sellerPlanPatch(listing.listingPlan);
    const planChanged = planPatch.listingPlan !== undefined && planPatch.listingPlan !== current.listingPlan;
    if (planChanged && current.status !== LISTING_STATUS.DRAFT) return res.status(409).json({ error: "Withdraw this listing to a draft before changing how it is advertised." });
    const nextPlan = planPatch.listingPlan || current.listingPlan;
    if (req.body.images !== undefined) {
      // Older paid adverts may still reference their original public photos; only new photos must be private uploads.
      const keptLegacy = nextPlan === "public-subscription" ? new Set(current.images || []) : new Set();
      const imageErrors = validatePrivateImageReferences(listing.images.filter((image) => !keptLegacy.has(image)), req.user.uid, req.params.id);
      if (imageErrors.length) return res.status(400).json({ errors: imageErrors });
      await scrubPrivateImageTokens({ bucket: storage.bucket(), images: listing.images.filter((image) => !keptLegacy.has(image)), ownerId: req.user.uid, carId: req.params.id });
    }
    if (planChanged && nextPlan === "dealer-network-free") {
      // Close public access before revoking any older public photo links.
      await syncSellerStorageStatus(req.params.id, { ...current, ...planPatch });
      const images = await protectPrivateSellerImages(req.params.id, current);
      listing.images = req.body.images === undefined ? images : listing.images;
    }
    delete listing.isFeatured;
    const historyUpdate = prepareVehicleHistoryUpdate({
      current,
      payload: req.body,
      listing,
    });
    let locationPatch = {};
    try {
      locationPatch = await buildSellerLocationPatch(listing.sellerPostcode);
    } catch (locationError) {
      res.status(400).json({ errors: [locationError.message] });
      return;
    }

    await docRef.set({
      ...historyUpdate.listing,
      ...planPatch,
      ...(historyUpdate.clearVehicleHistory ? {vehicleHistory: FieldValue.delete()} : {}),
      ...locationPatch,
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });

    const updated = await docRef.get();
    await syncSellerStorageStatus(req.params.id, updated.data());
    const changedFields = Object.keys(historyUpdate.listing || {}).filter((key) => JSON.stringify(current[key]) !== JSON.stringify(updated.data()[key])).slice(0, 12);
    await auditListing(req, planChanged ? "listing.plan_change" : "listing.update", planChanged ? "Changed how a listing is advertised" : "Edited a listing", req.params.id, updated.data(), { fields: changedFields, ...(planChanged ? { before: current.listingPlan, after: planPatch.listingPlan } : {}) });
    res.json({ car: serializeCar(updated) });
  } catch (error) {
    logger.error("Failed to update car", error);
    res.status(500).json({ error: "Unable to update listing." });
  }
});

app.patch("/cars/:id/status", requireAuth, rejectDealerAccount, requireAccountActive, async (req, res) => {
  try {
    const docRef = database.collection("cars").doc(req.params.id);
    const snapshot = await docRef.get();
    if (!snapshot.exists) {
      res.status(404).json({ error: "Listing not found." });
      return;
    }
    const current = snapshot.data();
    if (current.ownerId !== req.user.uid) {
      res.status(403).json({ error: "You can only edit your own listings." });
      return;
    }
    if (isDealerOwnedCar(current)) return res.status(403).json({ error: "Manage Dealer Network vehicles from your dealer inventory." });
    const status = String(req.body?.status || "").toLowerCase();
    if (![LISTING_STATUS.DRAFT, LISTING_STATUS.SOLD].includes(status)) {
      res.status(400).json({ error: "Only draft (withdraw) and sold statuses are supported. Use publish to submit a vehicle." });
      return;
    }
    if (current.status === LISTING_STATUS.DRAFT && status === LISTING_STATUS.SOLD) {
      res.status(400).json({ error: "A draft must be published before it can be marked sold." });
      return;
    }
    await syncSellerStorageStatus(req.params.id, { ...current, status });
    await docRef.set({ status, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    await auditListing(req, status === LISTING_STATUS.SOLD ? "listing.sold" : "listing.withdraw", status === LISTING_STATUS.SOLD ? "Marked a listing as sold" : "Withdrew a listing", req.params.id, current, { before: current.status, after: status });
    res.json({ car: serializeCar(await docRef.get()) });
  } catch (error) {
    logger.error("Failed to update listing status", error);
    res.status(500).json({ error: "Unable to update listing status." });
  }
});

app.post("/cars/:id/publish", requireAuth, rejectDealerAccount, requireAccountActive, async (req, res) => {
  try {
    const docRef = database.collection("cars").doc(req.params.id);
    const snapshot = await docRef.get();

    if (!snapshot.exists) {
      res.status(404).json({ error: "Listing not found." });
      return;
    }

    const car = snapshot.data();
    if (car.ownerId !== req.user.uid) {
      res.status(403).json({ error: "You can only publish your own listings." });
      return;
    }
    if (isDealerOwnedCar(car)) return res.status(403).json({ error: "Publish Dealer Network vehicles from your dealer inventory." });
    if (car.moderationStatus === "rejected") return res.status(403).json({ error: "This listing was rejected by the Mint Motor team and can't be published.", reason: car.moderationReason || "" });

    const errors = validatePublishListing(car);
    if (car.listingPlan === "dealer-network-free") {
      errors.push(...validateSellerIdentity(req.user));
      errors.push(...validatePrivateImageReferences(car.images, car.ownerId, req.params.id));
    } else {
      const profileSnapshot = await database.collection("users").doc(req.user.uid).get();
      errors.push(...validateSellerPublishRequirements({
        authUser: req.user,
        profile: profileSnapshot.exists ? profileSnapshot.data() : {},
      }));
    }
    if (errors.length) {
      res.status(400).json({ errors });
      return;
    }

    let locationPatch = {};
    if (!car.sellerGeo && car.sellerPostcode) {
      try {
        locationPatch = await buildSellerLocationPatch(car.sellerPostcode);
      } catch (locationError) {
        res.status(400).json({ errors: [locationError.message] });
        return;
      }
    }

    const historySelection = await refreshVehicleDataForPublish({
      car,
      lookupVehicle,
      selectVehicleHistoryForPublish,
      logger,
    });

    await docRef.set({
      ...locationPatch,
      vehicleHistory: historySelection.vehicleHistory,
      vehicleHistoryVerified: historySelection.vehicleHistoryVerified,
      status: LISTING_STATUS.PUBLISHED,
      publishedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });

    const updated = await docRef.get();
    await syncSellerStorageStatus(req.params.id, updated.data());
    await auditListing(req, "listing.publish", "Published a listing", req.params.id, updated.data(), { plan: car.listingPlan });
    res.json({ car: serializeCar(updated) });
  } catch (error) {
    logger.error("Failed to publish car", error);
    res.status(500).json({ error: "Unable to publish listing." });
  }
});

app.delete("/cars/:id", requireAuth, rejectDealerAccount, requireAccountActive, async (req, res) => {
  try {
    const docRef = database.collection("cars").doc(req.params.id);
    const snapshot = await docRef.get();

    if (!snapshot.exists) {
      res.status(404).json({ error: "Listing not found." });
      return;
    }

    if (snapshot.data().ownerId !== req.user.uid) {
      res.status(403).json({ error: "You can only delete your own listings." });
      return;
    }
    if (isDealerOwnedCar(snapshot.data())) return res.status(403).json({ error: "Manage Dealer Network vehicles from your dealer inventory." });

    await syncSellerStorageStatus(req.params.id, { ...snapshot.data(), status: "deleted" }, false);
    await docRef.delete();
    await auditListing(req, "listing.delete", "Deleted a listing", req.params.id, snapshot.data(), { status: snapshot.data().status });
    res.status(204).send("");
  } catch (error) {
    logger.error("Failed to delete car", error);
    res.status(500).json({ error: "Unable to delete listing." });
  }
});

async function getDealerPrivateCar(carId) {
  const [carSnapshot, privateSnapshot] = await Promise.all([
    database.collection("cars").doc(carId).get(),
    dealerPrivateRef(carId).get(),
  ]);
  if (!carSnapshot.exists) return null;
  return { car: carSnapshot.data(), privateData: privateSnapshot.exists ? privateSnapshot.data() : {} };
}

function validateDealerPrivatePayload(payload = {}) {
  const tradePrice = Number(payload.tradePrice);
  const dealerNotes = String(payload.dealerNotes || "").trim().slice(0, 3000);
  const errors = [];
  if (!Number.isFinite(tradePrice) || tradePrice < 0) errors.push("Enter a valid trade price.");
  return { privateData: { tradePrice, dealerNotes }, errors };
}

function hasActiveDealerSubscription(dealer = {}) {
  if (!["active", "trialing"].includes(dealer.dealerSubscriptionStatus)) return false;
  if (!dealer.dealerSubscriptionCurrentPeriodEnd) return true;
  const periodEnd = typeof dealer.dealerSubscriptionCurrentPeriodEnd.toDate === "function"
    ? dealer.dealerSubscriptionCurrentPeriodEnd.toDate()
    : new Date(dealer.dealerSubscriptionCurrentPeriodEnd);
  return !Number.isNaN(periodEnd.getTime()) && periodEnd.getTime() > Date.now();
}

app.get("/dealer/cars", requireDealer, async (req, res) => {
  const snapshot = await database.collection("cars").where("dealerId", "==", req.dealer.id).get();
  const cars = await Promise.all(snapshot.docs.map(async (doc) => {
    const privateSnapshot = await dealerPrivateRef(doc.id).get();
    return serializeDealerCar(doc, privateSnapshot.exists ? privateSnapshot.data() : {});
  }));
  res.json({ cars: applyCarFilters(cars, req.query) });
});

app.post("/dealer/cars", requireDealer, requireAccountActive, async (req, res) => {
  try {
    const { listing, errors } = validateListingPayload(req.body, { partial: true });
    const { privateData, errors: privateErrors } = validateDealerPrivatePayload(req.body);
    if (errors.length || privateErrors.length) return res.status(400).json({ errors: [...errors, ...privateErrors] });
    const ref = database.collection("cars").doc();
    await database.runTransaction(async (transaction) => {
      transaction.set(ref, {
        ...listing,
        ownerId: req.dealer.id,
        ownerEmail: req.dealer.email,
        ownerType: "dealer",
        dealerId: req.dealer.id,
        sellerType: "dealer",
        visibility: "public",
        status: LISTING_STATUS.DRAFT,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      transaction.set(dealerPrivateRef(ref.id), { carId: ref.id, dealerId: req.dealer.id, ...privateData, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    });
    await auditListing(req, "listing.create", "Added a car to stock", ref.id, { ...listing, dealerId: req.dealer.id });
    res.status(201).json({ car: serializeDealerCar(await ref.get(), privateData) });
  } catch (error) {
    logger.error("Failed to create dealer listing", error);
    res.status(500).json({ error: "Unable to create dealer listing." });
  }
});

app.post("/dealer/cars/bulk", requireDealer, requireAccountActive, async (req, res) => {
  try {
    const inventory = await database.collection("cars").where("dealerId", "==", req.dealer.id).get();
    const existingRegistrations = new Set(inventory.docs.map((doc) => normalizeRegistration(doc.data().registrationNumber)).filter(Boolean));
    const { error, results } = validateBulkRows(req.body?.rows, { validateListingPayload, validateDealerPrivatePayload, existingRegistrations });
    if (error) return res.status(400).json({ error });
    const valid = results.filter((result) => result.listing);
    const batch = database.batch();
    for (const result of valid) {
      const ref = database.collection("cars").doc();
      result.id = ref.id;
      batch.set(ref, {
        ...result.listing,
        isFeatured: false,
        ownerId: req.dealer.id,
        ownerEmail: req.dealer.email,
        ownerType: "dealer",
        dealerId: req.dealer.id,
        sellerType: "dealer",
        visibility: "public",
        status: LISTING_STATUS.DRAFT,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      batch.set(dealerPrivateRef(ref.id), { carId: ref.id, dealerId: req.dealer.id, ...result.privateData, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    }
    if (valid.length) await batch.commit();
    if (valid.length) await auditReq(req, { action: "listing.bulk_create", category: "listing", target: { type: "dealer", id: req.dealer.id, label: req.dealer.businessName || "Dealer stock" }, summary: `Bulk added ${valid.length} cars`, details: { ownerId: req.dealer.id, created: valid.length, rejectedRows: results.length - valid.length } });
    // Row-level problems are results, not a failed request, so the dealer can fix and resubmit those rows.
    res.status(valid.length ? 201 : 200).json({
      created: valid.length,
      results: results.map((result) => result.id ? { row: result.row, id: result.id } : { row: result.row, errors: result.errors }),
    });
  } catch (error) {
    logger.error("Failed to bulk create dealer listings", error);
    res.status(500).json({ error: "Unable to add these vehicles." });
  }
});

app.post("/dealer/cars/lookup", requireDealer, requireAccountActive, async (req, res) => {
  const error = validateLookupRequest(req.body?.vehicles);
  if (error) return res.status(400).json({ error });
  try {
    res.json({ results: await lookupRegistrations(req.body.vehicles, { lookupVehicle, safeVehicleLookup }) });
  } catch (lookupError) {
    logger.error("Dealer registration lookup failed", lookupError);
    res.status(500).json({ error: "Unable to look up these vehicles." });
  }
});

app.get("/dealer/cars/:id", requireDealer, async (req, res) => {
  const record = await getDealerPrivateCar(req.params.id);
  if (!record || record.car.dealerId !== req.dealer.id) return res.status(404).json({ error: "Listing not found." });
  res.json({ car: serializeDealerCar({ id: req.params.id, ...record.car }, record.privateData) });
});

app.patch("/dealer/cars/:id", requireDealer, requireAccountActive, async (req, res) => {
  const record = await getDealerPrivateCar(req.params.id);
  if (!record) return res.status(404).json({ error: "Listing not found." });
  if (record.car.dealerId !== req.dealer.id) return res.status(403).json({ error: "You can only edit your own listings." });
  const { listing, errors } = validateListingPayload(req.body, { partial: true });
  const hasPrivateChanges = Object.prototype.hasOwnProperty.call(req.body, "tradePrice") || Object.prototype.hasOwnProperty.call(req.body, "dealerNotes");
  const privateResult = hasPrivateChanges ? validateDealerPrivatePayload({ ...record.privateData, ...req.body }) : { privateData: record.privateData, errors: [] };
  if (errors.length || privateResult.errors.length) return res.status(400).json({ errors: [...errors, ...privateResult.errors] });
  const isPromotingToFeatured = record.car.status === DEALER_LISTING_STATUS.ACTIVE && record.car.isFeatured !== true && listing.isFeatured === true;
  if (isPromotingToFeatured && !hasActiveDealerSubscription(req.dealer)) {
    return res.status(403).json({ error: "Choose an active Dealer Network plan before using a featured listing." });
  }
  try {
    await database.runTransaction(async (transaction) => {
      if (isPromotingToFeatured) {
        const featuredLimit = Number(req.dealer.dealerFeaturedListingLimit || 0);
        const featuredListings = await transaction.get(database.collection("cars")
          .where("dealerId", "==", req.dealer.id)
          .where("status", "==", DEALER_LISTING_STATUS.ACTIVE)
          .where("isFeatured", "==", true));
        if (!Number.isFinite(featuredLimit) || featuredLimit < 1 || featuredListings.size >= featuredLimit) {
          throw Object.assign(new Error(`Your plan allows ${featuredLimit} featured Dealer Network listings. Choose a higher plan or remove featured status from another listing.`), { statusCode: 403 });
        }
      }
      transaction.set(database.collection("cars").doc(req.params.id), { ...listing, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      if (hasPrivateChanges) transaction.set(dealerPrivateRef(req.params.id), { ...privateResult.privateData, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
    throw error;
  }
  await auditListing(req, "listing.update", "Edited a car", req.params.id, record.car, { fields: Object.keys(listing).filter((key) => JSON.stringify(record.car[key]) !== JSON.stringify(listing[key])).slice(0, 12) });
  res.json({ car: serializeDealerCar(await database.collection("cars").doc(req.params.id).get(), privateResult.privateData) });
});

// Dealers withdraw a car to a draft or mark it sold. Going live only happens through publish, which enforces the plan limits.
app.post("/dealer/cars/:id/status", requireDealer, requireAccountActive, async (req, res) => {
  const status = String(req.body?.status || "").toLowerCase();
  if (![DEALER_LISTING_STATUS.DRAFT, DEALER_LISTING_STATUS.SOLD].includes(status)) return res.status(400).json({ error: "Use publish to make a listing live. Only draft (withdraw) and sold are supported here." });
  const record = await getDealerPrivateCar(req.params.id);
  if (!record) return res.status(404).json({ error: "Listing not found." });
  if (record.car.dealerId !== req.dealer.id) return res.status(403).json({ error: "You can only change your own listings." });
  await database.collection("cars").doc(req.params.id).set({ status, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  await auditListing(req, status === DEALER_LISTING_STATUS.SOLD ? "listing.sold" : "listing.withdraw", status === DEALER_LISTING_STATUS.SOLD ? "Marked a car as sold" : "Withdrew a car", req.params.id, record.car, { before: record.car.status, after: status });
  res.json({ car: serializeDealerCar(await database.collection("cars").doc(req.params.id).get(), record.privateData) });
});

app.delete("/dealer/cars/:id", requireDealer, requireAccountActive, async (req, res) => {
  const record = await getDealerPrivateCar(req.params.id);
  if (!record) return res.status(404).json({ error: "Listing not found." });
  if (record.car.dealerId !== req.dealer.id) return res.status(403).json({ error: "You can only delete your own listings." });
  await database.runTransaction(async (transaction) => {
    transaction.delete(database.collection("cars").doc(req.params.id));
    transaction.delete(dealerPrivateRef(req.params.id));
  });
  await auditListing(req, "listing.delete", "Deleted a car", req.params.id, record.car, { status: record.car.status });
  res.status(204).send("");
});

app.post("/dealer/cars/:id/publish", requireDealer, requireAccountActive, async (req, res) => {
  const record = await getDealerPrivateCar(req.params.id);
  if (!record) return res.status(404).json({ error: "Listing not found." });
  if (record.car.dealerId !== req.dealer.id) return res.status(403).json({ error: "You can only publish your own listings." });
  if (record.car.moderationStatus === "rejected") return res.status(403).json({ error: "This listing was rejected by the Mint Motor team and can't be published.", reason: record.car.moderationReason || "" });
  if (!hasActiveDealerSubscription(req.dealer)) {
    return res.status(403).json({ error: "Choose an active Dealer Network plan before publishing listings." });
  }
  const activeLimit = Number(req.dealer.dealerActiveListingLimit || 0);
  const featuredLimit = Number(req.dealer.dealerFeaturedListingLimit || 0);
  const isAlreadyActive = record.car.status === DEALER_LISTING_STATUS.ACTIVE;
  if (!isAlreadyActive && (!Number.isFinite(activeLimit) || activeLimit < 1)) {
    return res.status(403).json({ error: "Your current Dealer Network plan does not include active listings." });
  }
  const errors = validatePublishListing(record.car);
  if (errors.length) return res.status(400).json({ errors });
  const historySelection = await refreshVehicleDataForPublish({
    car: record.car,
    lookupVehicle,
    selectVehicleHistoryForPublish,
    logger,
  });
  try {
    await database.runTransaction(async (transaction) => {
      if (!isAlreadyActive) {
        const activeListings = await transaction.get(database.collection("cars")
          .where("dealerId", "==", req.dealer.id)
          .where("status", "==", DEALER_LISTING_STATUS.ACTIVE));
        if (activeListings.size >= activeLimit) {
          throw Object.assign(new Error(`Your plan allows ${activeLimit} active Dealer Network listings. Upgrade your plan or unpublish a listing to continue.`), { statusCode: 403 });
        }
        if (record.car.isFeatured === true) {
          const featuredListings = await transaction.get(database.collection("cars")
            .where("dealerId", "==", req.dealer.id)
            .where("status", "==", DEALER_LISTING_STATUS.ACTIVE)
            .where("isFeatured", "==", true));
          if (!Number.isFinite(featuredLimit) || featuredLimit < 1 || featuredListings.size >= featuredLimit) {
            throw Object.assign(new Error(`Your plan allows ${featuredLimit} featured Dealer Network listings. Choose a higher plan or remove featured status from another listing.`), { statusCode: 403 });
          }
        }
      }
      transaction.set(database.collection("cars").doc(req.params.id), {
        vehicleHistory: historySelection.vehicleHistory,
        vehicleHistoryVerified: historySelection.vehicleHistoryVerified,
        status: DEALER_LISTING_STATUS.ACTIVE,
        publishedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      }, { merge: true });
    });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ error: error.message });
    throw error;
  }
  await auditListing(req, "listing.publish", "Published a car to the Mint Motor website", req.params.id, record.car);
  res.json({ car: serializeDealerCar(await database.collection("cars").doc(req.params.id).get(), record.privateData) });
});

async function approvedDealerIds() {
  const snapshot = await database.collection("dealers").where("dealerStatus", "==", DEALER_STATUS.APPROVED).get();
  return new Set(snapshot.docs.map((doc) => doc.id));
}

app.get("/dealer/network/cars", requireDealer, async (req, res) => {
  const carsSnapshot = await database.collection("cars").where("visibility", "==", "dealer-network").get();
  const cars = carsSnapshot.docs.filter((doc) => {
    const car = doc.data();
    return car.sellerType === "private" && car.listingPlan === "dealer-network-free" && car.status === LISTING_STATUS.PUBLISHED && !isModeratedOut(car);
  }).map((doc) => {
    return dealerSubmission(serializeCar(doc));
  });
  res.json({ cars: applyCarFilters(cars, req.query) });
});

app.get("/dealer/network/cars/:id", requireDealer, async (req, res) => {
  const record = await getDealerPrivateCar(req.params.id);
  if (!record || record.car.visibility !== "dealer-network" || record.car.status !== LISTING_STATUS.PUBLISHED || record.car.sellerType !== "private" || record.car.listingPlan !== "dealer-network-free" || isModeratedOut(record.car)) {
    return res.status(404).json({ error: "Vehicle not found." });
  }
  res.json({ car: dealerSubmission({ id: req.params.id, ...record.car }), seller: null });
});

app.post("/dealer/network/cars/:id/enquiries", requireDealer, requireAccountActive, async (req, res) => {
  const record = await getDealerPrivateCar(req.params.id);
  if (!record || record.car.visibility !== "dealer-network" || record.car.status !== LISTING_STATUS.PUBLISHED || record.car.sellerType !== "private" || record.car.listingPlan !== "dealer-network-free" || isModeratedOut(record.car)) {
    return res.status(404).json({ error: "Vehicle not found." });
  }
  const message = String(req.body?.message || "").trim();
  const offerAmount = req.body?.offerAmount === undefined ? null : Number(req.body.offerAmount);
  if (message.length < 10 || message.length > 2000) return res.status(400).json({ error: "Message must be between 10 and 2,000 characters." });
  if (offerAmount !== null && (!Number.isFinite(offerAmount) || offerAmount < 0)) return res.status(400).json({ error: "Offer amount must be a valid GBP value." });
  const ref = await database.collection("dealerEnquiries").add({ carId: req.params.id, buyerDealerId: req.dealer.id, sellerOwnerId: record.car.ownerId, sellerDealerId: record.car.dealerId || null, message, offerAmount, status: "submitted", createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
  res.status(201).json({ enquiry: serializeEnquiry(await ref.get()) });
});

app.get("/dealer/enquiries", requireDealer, async (req, res) => {
  const [buyer, seller] = await Promise.all([
    database.collection("dealerEnquiries").where("buyerDealerId", "==", req.dealer.id).get(),
    database.collection("dealerEnquiries").where("sellerDealerId", "==", req.dealer.id).get(),
  ]);
  const records = new Map([...buyer.docs, ...seller.docs].map((doc) => [doc.id, serializeEnquiry(doc)]));
  res.json({ enquiries: [...records.values()].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))) });
});

app.get("/cars/:id/distance", async (req, res) => {
  try {
    const existing = await database.collection("cars").doc(req.params.id).get();
    if (!existing.exists || !isPublicMarketplaceCar(existing.data()) || existing.data().status === LISTING_STATUS.SOLD) return res.status(404).json({ error: "Vehicle not found." });
    const buyerPostcode = String(req.query.postcode || "");
    const buyerLocation = await lookupPostcode(buyerPostcode);

    if (!buyerLocation) {
      res.status(400).json({ error: "Enter a valid UK postcode." });
      return;
    }

    const snapshot = await database.collection("cars").doc(req.params.id).get();
    if (!snapshot.exists || (snapshot.data().status !== LISTING_STATUS.PUBLISHED && snapshot.data().status !== DEALER_LISTING_STATUS.ACTIVE)) {
      res.status(404).json({ error: "Vehicle not found." });
      return;
    }

    const car = snapshot.data();
    if (!car.sellerGeo || typeof car.sellerGeo.lat !== "number" || typeof car.sellerGeo.lng !== "number") {
      res.status(409).json({ error: "Distance is not available for this listing yet." });
      return;
    }

    res.json({
      distanceMiles: calculateDistanceMiles(buyerLocation.geo, car.sellerGeo),
      buyerPostcodeNormalized: buyerLocation.postcode,
    });
  } catch (error) {
    logger.error("Failed to calculate distance", error);
    res.status(500).json({ error: "We could not check distance right now." });
  }
});


app.post("/cars/:id/enquiries", async (req, res) => {
  try {
    const carRef = database.collection("cars").doc(req.params.id);
    const carSnapshot = await carRef.get();

    if (!carSnapshot.exists || !isPublicMarketplaceCar(carSnapshot.data())) {
      res.status(404).json({ error: "Vehicle not found." });
      return;
    }

    if (carSnapshot.data().status === LISTING_STATUS.SOLD) {
      res.status(409).json({ error: "This listing is sold and cannot receive enquiries." });
      return;
    }

    const { enquiry, errors } = validateEnquiryPayload(req.body);
    if (errors.length) {
      res.status(400).json({ errors });
      return;
    }

    const car = carSnapshot.data();
    if (car.allowEnquiries === false) {
      res.status(409).json({ error: "This listing is not accepting enquiries." });
      return;
    }

    const sellerEmail = String(car.contactEmail || car.ownerEmail || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sellerEmail)) {
      res.status(422).json({ error: "This listing cannot receive enquiry emails." });
      return;
    }

    const carTitle = `${car.year || ""} ${car.make || ""} ${car.model || ""}`.trim();
    try {
      await sendEnquiryEmail({
        to: sellerEmail,
        replyTo: enquiry.email,
        carTitle,
        carId: req.params.id,
        enquiry,
      }, {
        apiKey: process.env.RESEND_API_KEY,
        from: process.env.RESEND_FROM_EMAIL,
      });
    } catch (error) {
      if (error instanceof EnquiryEmailDeliveryError) {
        logger.error("Unable to deliver enquiry email", error);
        res.status(502).json({ error: "Unable to deliver enquiry email." });
        return;
      }
      throw error;
    }

    const enquiryRef = await database.collection("enquiries").add({
      ...enquiry,
      carId: req.params.id,
      carTitle,
      sellerId: car.ownerId,
      sellerEmail,
      status: "new",
      createdAt: FieldValue.serverTimestamp(),
    });

    res.status(201).json({ id: enquiryRef.id, ok: true });
  } catch (error) {
    logger.error("Failed to create enquiry", error);
    res.status(500).json({ error: "Unable to send enquiry." });
  }
});

app.get("/me/listings", requireAuth, rejectDealerAccount, async (req, res) => {
  try {
    const snapshot = await database.collection("cars")
      .where("ownerId", "==", req.user.uid)
      .get();
    const cars = snapshot.docs.map(serializeCar)
      .filter((car) => !isDealerOwnedCar(car))
      .sort((a, b) => toMillis(b.updatedAt || b.createdAt) - toMillis(a.updatedAt || a.createdAt));

    res.json({ cars });
  } catch (error) {
    logger.error("Failed to load seller listings", error);
    res.status(500).json({ error: "Unable to load your listings." });
  }
});

app.get("/me/dealer-enquiries", requireAuth, rejectDealerAccount, async (req, res) => {
  try {
    const snapshot = await database.collection("dealerEnquiries").where("sellerOwnerId", "==", req.user.uid).get();
    const enquiries = await Promise.all(snapshot.docs.map(async (doc) => {
      const data = doc.data();
      const [vehicle, dealer] = await Promise.all([database.collection("cars").doc(data.carId).get(), database.collection("dealers").doc(data.buyerDealerId).get()]);
      const car = vehicle.exists && vehicle.data().ownerId === req.user.uid ? vehicle.data() : {};
      const business = dealer.exists ? dealer.data() : {};
      return { id: doc.id, carId: data.carId, message: data.message || "", offerAmount: data.offerAmount ?? null, status: data.status || "submitted", createdAt: serializeDate(data.createdAt), vehicle: { id: data.carId, make: car.make || "", model: car.model || "", year: car.year || null }, dealer: { businessName: business.businessName || "Dealership", email: business.email || "", phone: business.phone || "", website: business.website || "" } };
    }));
    res.json({ enquiries: enquiries.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt)) });
  } catch (error) { logger.error("Failed to load seller dealer enquiries", error); res.status(500).json({ error: "Unable to load dealer enquiries." }); }
});

app.get("/me/enquiries", requireAuth, rejectDealerAccount, async (req, res) => {
  try {
    const snapshot = await database.collection("enquiries")
      .where("sellerId", "==", req.user.uid)
      .get();
    const enquiries = snapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate?.().toISOString?.() || data.createdAt || null,
      };
    }).sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));

    res.json({ enquiries });
  } catch (error) {
    logger.error("Failed to load enquiries", error);
    res.status(500).json({ error: "Unable to load enquiries." });
  }
});

app.post("/admin/import/scs", requirePermission("import.run"), async (req, res) => {
  try {
    const result = await syncScsStock({
      ownerId: SCS_OWNER_ID,
      downloadStockImages: req.body?.downloadImages !== false,
    });
    await auditReq(req, { action: "import.scs", category: "settings", target: { type: "import", id: "scs", label: "SCS stock" }, summary: "Imported SCS stock", details: { downloadImages: req.body?.downloadImages !== false } });
    res.json({ ownerId: SCS_OWNER_ID, ...result });
  } catch (error) {
    logger.error("Failed to import SCS stock", error);
    res.status(502).json({ error: error.message || "Unable to import SCS stock." });
  }
});

app.get("/admin/summary", requirePermission("stats.read"), async (_req, res) => {
  try {
    const [carsSnapshot, enquiriesSnapshot, usersSnapshot] = await Promise.all([
      database.collection("cars").get(),
      database.collection("enquiries").get(),
      database.collection("users").get(),
    ]);

    const cars = carsSnapshot.docs.map(serializeCar);
    const enquiries = enquiriesSnapshot.docs.map(serializeEnquiry);
    const users = usersSnapshot.docs.map(serializeUser);

    const publishedCars = cars.filter((car) => car.status === LISTING_STATUS.PUBLISHED);
    const draftCars = cars.filter((car) => car.status === LISTING_STATUS.DRAFT);
    const openEnquiries = enquiries.filter((enquiry) => enquiry.status !== ENQUIRY_STATUS.CLOSED);

    res.json({
      summary: {
        totalCars: cars.length,
        publishedCars: publishedCars.length,
        draftCars: draftCars.length,
        totalEnquiries: enquiries.length,
        openEnquiries: openEnquiries.length,
        totalUsers: users.length,
      },
      latestCars: cars
        .sort((a, b) => toMillis(b.updatedAt || b.createdAt) - toMillis(a.updatedAt || a.createdAt))
        .slice(0, 5),
      latestEnquiries: enquiries
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
        .slice(0, 5),
    });
  } catch (error) {
    logger.error("Failed to load admin summary", error);
    res.status(500).json({ error: "Unable to load admin summary." });
  }
});

app.get("/admin/cars", requirePermission("listings.read"), async (req, res) => {
  try {
    const [snapshot, dealersSnapshot] = await Promise.all([database.collection("cars").get(), database.collection("dealers").get()]);
    const dealerNames = new Map(dealersSnapshot.docs.map((doc) => [doc.id, doc.data().businessName]));
    // Each car says which kind of listing it is and who owns it, so the console can tell the three apart at a glance.
    const labelled = snapshot.docs.map(serializeCar).map((car) => ({ ...car, kind: listingKind(car), kindLabel: LISTING_KIND_LABELS[listingKind(car)], ownerLabel: car.dealerId ? dealerNames.get(car.dealerId) || "Dealer" : car.ownerEmail || car.contactName || "" }));
    res.json({ cars: applyAdminCarFilters(labelled, req.query) });
  } catch (error) {
    logger.error("Failed to load admin cars", error);
    res.status(500).json({ error: "Unable to load admin listings." });
  }
});

app.patch("/admin/cars/scs-status", requirePermission("import.run"), async (req, res) => {
  const status = String(req.body?.status || "").trim().toLowerCase();
  if (![LISTING_STATUS.PUBLISHED, LISTING_STATUS.DRAFT].includes(status)) {
    res.status(400).json({ error: "SCS stock status must be published or draft." });
    return;
  }

  try {
    const result = await updateScsStockStatus({
      database,
      status,
      timestamp: FieldValue.serverTimestamp(),
    });
    await auditReq(req, { action: "import.scs_status", category: "settings", target: { type: "import", id: "scs", label: "SCS stock" }, summary: `Set all SCS stock to ${status}`, details: { status } });
    res.json(result);
  } catch (error) {
    logger.error("Failed to update SCS stock status", error);
    res.status(500).json({ error: "Unable to update SCS stock status." });
  }
});

app.patch("/admin/cars/:id", requirePermission("listings.edit"), async (req, res) => {
  try {
    const { patch, errors } = validateAdminCarPayload(req.body);
    if (errors.length) {
      res.status(400).json({ errors });
      return;
    }

    const docRef = database.collection("cars").doc(req.params.id);
    const snapshot = await docRef.get();

    if (!snapshot.exists) {
      res.status(404).json({ error: "Listing not found." });
      return;
    }

    const update = {
      ...patch,
      updatedAt: FieldValue.serverTimestamp(),
    };

    if (patch.status === LISTING_STATUS.PUBLISHED && !snapshot.data().publishedAt) {
      update.publishedAt = FieldValue.serverTimestamp();
    }

    const before = snapshot.data();
    if (patch.isFeatured !== undefined && !req.adminPermissions.has("listings.feature")) return res.status(403).json({ code: "PERMISSION_DENIED", error: "Your role can't feature listings.", permission: "listings.feature" });
    await docRef.set(update, { merge: true });

    const updated = await docRef.get();
    const label = [before.year, before.make, before.model].filter(Boolean).join(" ");
    const changed = Object.keys(patch).filter((key) => before[key] !== patch[key]);
    const action = patch.isFeatured !== undefined && patch.isFeatured !== (before.isFeatured === true) ? (patch.isFeatured ? "listing.feature" : "listing.unfeature") : "listing.admin_update";
    if (changed.length) await auditReq(req, { action, category: "listing", target: { type: "listing", id: req.params.id, label }, summary: action === "listing.feature" ? "Featured a listing" : action === "listing.unfeature" ? "Removed a listing's featured status" : "Edited a listing", details: { ownerId: before.ownerId, before: Object.fromEntries(changed.map((key) => [key, before[key]])), after: Object.fromEntries(changed.map((key) => [key, patch[key]])) } });
    res.json({ car: serializeCar(updated) });
  } catch (error) {
    logger.error("Failed to update admin car", error);
    res.status(500).json({ error: "Unable to update listing." });
  }
});

app.delete("/admin/cars/:id", requirePermission("listings.delete"), requireConfirmation, async (req, res) => {
  try {
    const docRef = database.collection("cars").doc(req.params.id);
    const snapshot = await docRef.get();

    if (!snapshot.exists) {
      res.status(404).json({ error: "Listing not found." });
      return;
    }

    const doomed = snapshot.data();
    await docRef.delete();
    await auditReq(req, { action: "listing.delete", category: "listing", target: { type: "listing", id: req.params.id, label: [doomed.year, doomed.make, doomed.model].filter(Boolean).join(" ") }, summary: "Deleted a listing", details: { ownerId: doomed.ownerId, status: doomed.status } });
    res.status(204).send("");
  } catch (error) {
    logger.error("Failed to delete admin car", error);
    res.status(500).json({ error: "Unable to delete listing." });
  }
});

app.get("/admin/enquiries", requirePermission("enquiries.manage"), async (req, res) => {
  try {
    const snapshot = await database.collection("enquiries").get();
    let enquiries = snapshot.docs.map(serializeEnquiry);

    if (req.query.status) {
      enquiries = enquiries.filter((enquiry) => enquiry.status === req.query.status);
    }

    enquiries.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    res.json({ enquiries: enquiries.slice(0, Math.min(Number(req.query.limit) || 100, 200)) });
  } catch (error) {
    logger.error("Failed to load admin enquiries", error);
    res.status(500).json({ error: "Unable to load enquiries." });
  }
});

app.patch("/admin/enquiries/:id", requirePermission("enquiries.manage"), async (req, res) => {
  try {
    const { patch, errors } = validateAdminEnquiryPayload(req.body);
    if (errors.length) {
      res.status(400).json({ errors });
      return;
    }

    const docRef = database.collection("enquiries").doc(req.params.id);
    const snapshot = await docRef.get();

    if (!snapshot.exists) {
      res.status(404).json({ error: "Enquiry not found." });
      return;
    }

    await docRef.set({
      ...patch,
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });

    const updated = await docRef.get();
    await auditReq(req, { action: "enquiry.update", category: "enquiry", target: { type: "enquiry", id: req.params.id, label: snapshot.data().carTitle || "Enquiry" }, summary: "Updated an enquiry", details: { before: snapshot.data().status, after: patch.status } });
    res.json({ enquiry: serializeEnquiry(updated) });
  } catch (error) {
    logger.error("Failed to update admin enquiry", error);
    res.status(500).json({ error: "Unable to update enquiry." });
  }
});

app.get("/admin/users", requirePermission("users.read"), async (req, res) => {
  try {
    const [snapshot, carsSnapshot] = await Promise.all([database.collection("users").get(), database.collection("cars").get()]);
    const listingCounts = new Map();
    for (const car of carsSnapshot.docs) listingCounts.set(car.data().ownerId, (listingCounts.get(car.data().ownerId) || 0) + 1);
    let users = snapshot.docs.map((doc) => ({ ...serializeUser(doc), status: doc.data().status || "active", adminVerified: doc.data().adminVerified === true, listingCount: listingCounts.get(doc.id) || 0 }));
    if (req.query.status) users = users.filter((user) => user.status === req.query.status);
    if (req.query.role) users = users.filter((user) => user.role === req.query.role);
    const text = String(req.query.q || req.query.search || "").trim().toLowerCase();

    if (text) {
      users = users.filter((user) => {
        const haystack = [user.email, user.displayName, user.phone, user.role].join(" ").toLowerCase();
        return haystack.includes(text);
      });
    }

    users.sort((a, b) => toMillis(b.updatedAt || b.createdAt) - toMillis(a.updatedAt || a.createdAt));
    res.json({ users: users.slice(0, Math.min(Number(req.query.limit) || 100, 200)) });
  } catch (error) {
    logger.error("Failed to load admin users", error);
    res.status(500).json({ error: "Unable to load users." });
  }
});

app.patch("/admin/users/:uid", requirePermission("users.manage"), async (req, res) => {
  try {
    const { patch, errors } = validateAdminUserPayload(req.body);
    if (errors.length) {
      res.status(400).json({ errors });
      return;
    }
    // Roles are managed under Team, by owners only, so support staff can't promote anyone.
    if (patch.role !== undefined && !req.adminPermissions.has("team.manage")) return res.status(403).json({ code: "PERMISSION_DENIED", error: "Only an owner can change account roles.", permission: "team.manage" });

    const userRef = database.collection("users").doc(req.params.uid);
    const beforeUser = (await userRef.get()).data() || {};
    const update = {
      ...patch,
      uid: req.params.uid,
      updatedAt: FieldValue.serverTimestamp(),
    };

    await userRef.set(update, { merge: true });

    if (patch.role) {
      try {
        const userRecord = await admin.auth().getUser(req.params.uid);
        await admin.auth().setCustomUserClaims(req.params.uid, {
          ...(userRecord.customClaims || {}),
          admin: patch.role === USER_ROLES.ADMIN,
          role: patch.role,
        });
      } catch (claimError) {
        logger.warn("Unable to update custom claims for user", claimError);
      }
    }

    const updated = await userRef.get();
    await auditReq(req, { action: patch.role !== undefined && patch.role !== beforeUser.role ? "user.role_change" : "user.update", category: "account", target: { type: "user", id: req.params.uid, label: beforeUser.email || req.params.uid }, summary: patch.role !== undefined && patch.role !== beforeUser.role ? `Changed ${beforeUser.email || "an account"} to ${patch.role}` : "Edited an account", details: { before: Object.fromEntries(Object.keys(patch).map((key) => [key, beforeUser[key]])), after: patch } });
    res.json({ user: serializeUser(updated) });
  } catch (error) {
    logger.error("Failed to update admin user", error);
    res.status(500).json({ error: "Unable to update user." });
  }
});

app.get("/platform-settings/homepage", async (req, res) => {
  try {
    const doc = await database.collection("platform_settings").doc("homepage").get();
    res.json(doc.exists ? doc.data() : {});
  } catch (error) {
    logger.error("Failed to fetch homepage settings", error);
    res.status(500).json({ error: "Unable to fetch homepage settings." });
  }
});

app.put("/admin/platform-settings/homepage", requirePermission("content.manage"), async (req, res) => {
  try {
    const patch = { ...req.body, updatedAt: FieldValue.serverTimestamp() };
    await database.collection("platform_settings").doc("homepage").set(patch, { merge: true });
    
    const updated = await database.collection("platform_settings").doc("homepage").get();
    await auditReq(req, { action: "content.homepage_update", category: "content", target: { type: "settings", id: "homepage", label: "Homepage content" }, summary: "Updated the homepage content", details: { fields: Object.keys(req.body || {}) } });
    res.json(updated.exists ? updated.data() : {});
  } catch (error) {
    logger.error("Failed to update homepage settings", error);
    res.status(500).json({ error: "Unable to update homepage settings." });
  }
});

app.use("/admin", createAdminRouter({
  database, admin, FieldValue, logger, auth: adminAuth, audit,
  serializeCar, serializeUser, serializeEnquiry, getStripeClient, validateRecurringPrice,
}));
app.use(createPublicHooks({ database, FieldValue, logger, optionalAuth, requireDealer, isPublicMarketplaceCar, audit, crypto }));

app.use((req, res) => {
  res.status(404).json({ error: `No route for ${req.method} ${req.path}` });
});

exports.mintapi = onRequest({ region: "us-central1", timeoutSeconds: 540, memory: "1GiB", secrets: [stripeSecretKey, stripeWebhookSecret] }, app);
exports.app = app;
exports.sellerRetirementReconciliation = onSchedule({ schedule: "every 60 minutes", timeZone: "Etc/UTC", region: "us-central1", timeoutSeconds: 540, memory: "1GiB" }, async () => {
  // Moves photos of every non-public private advert (dealer-only or withdrawn) to private storage and revokes old links.
  const result = await protectExistingSellerMedia({ database, storageStatusDatabase, bucket: storage.bucket(), dryRun: false });
  if (result.errors.length) throw new Error(`${result.errors.length} private seller photo migrations need a retry.`);
});
exports.accountDeletionReconciliation = onSchedule({
  schedule: "every 60 minutes",
  timeZone: "Etc/UTC",
  region: "us-central1",
  timeoutSeconds: 540,
  memory: "1GiB",
  secrets: [stripeSecretKey],
}, async () => {
  const result = await processDueAccountDeletions({
    database,
    storageStatusDatabase,
    storage,
    admin,
    stripe: getStripeClient(),
    now: new Date(),
    timestamp: FieldValue.serverTimestamp(),
    logger,
  });
  if (result.failed) {
    logger.error("Some account deletion requests still need reconciliation", result);
    throw new Error(`${result.failed} account deletion request(s) need a retry.`);
  }
});












