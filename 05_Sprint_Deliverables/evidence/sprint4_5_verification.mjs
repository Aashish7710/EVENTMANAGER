import { createRequire } from "module";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const reqServer = createRequire(new URL("../../server/package.json", import.meta.url));
const express = reqServer("express");
const cookieParser = reqServer("cookie-parser");
const mongoose = reqServer("mongoose");

const reqTest = createRequire("file:///C:/Users/abhij/.gemini/antigravity/scratch/EVENTMANAGER/server/package.json");
const { MongoMemoryServer } = reqTest("mongodb-memory-server");

import authRoutes from "../../server/routers/auth.js";
import eventRoutes from "../../server/routers/event.js";
import clubRoutes from "../../server/routers/club.js";
import adminRoutes from "../../server/routers/admin.js";

const app = express();
app.use(express.json({ limit: "10mb" }));
app.use(cookieParser());
app.use("/api/auth", authRoutes);
app.use("/api/users", authRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/clubs", clubRoutes);
app.use("/api/admin", adminRoutes);

let mongod;
let server;

async function reqJson(baseUrl, method, route, body = null) {
  const opts = {
    method,
    headers: { "Content-Type": "application/json" },
  };
  if (body !== null) opts.body = JSON.stringify(body);
  const res = await fetch(`${baseUrl}${route}`, opts);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, data: json };
}

try {
  console.log("=========================================================");
  console.log("  SPRINT 4 & 5 FEATURE IMPLEMENTATION VERIFICATION LOG   ");
  console.log("=========================================================");
  console.log(`Timestamp: ${new Date().toISOString()}`);

  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri(), { dbName: "eventmanager_verify" });

  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`Ephemeral Express server listening at ${baseUrl}\n`);

  // Seed user & event
  const regUser = await reqJson(baseUrl, "POST", "/api/auth/register", {
    fullName: "Test Student",
    email: "student.verify@mnnit.ac.in",
    password: "Password@123",
    rollNo: "20243006",
    branch: "CSE",
    year: "3",
    program: "BTECH",
  });
  console.log(`[SETUP] Student Register: HTTP ${regUser.status}, userId=${regUser.data?.user?._id}`);

  const createEvt = await reqJson(baseUrl, "POST", "/api/events", {
    title: "Paid Tech Workshop",
    venue: "Seminar Hall",
    startTime: new Date(Date.now() + 86400000).toISOString(),
    endTime: new Date(Date.now() + 90000000).toISOString(),
    totalSeats: 10,
    entryFee: 199,
    provideCertificate: true,
    clubName: "CC Club",
  });
  const eventId = createEvt.data?._id;
  console.log(`[SETUP] Paid Event Created: HTTP ${createEvt.status}, eventId=${eventId}, entryFee=${createEvt.data?.entryFee}`);

  // 1. Sprint 4 Checks
  console.log("\n--- SPRINT 4 VERIFICATION (Payments, Ticket PDF, Verification Hashes) ---");
  const rzpOrder = await reqJson(baseUrl, "POST", "/api/payment/create-order", {
    eventId,
    studentId: regUser.data?.user?._id,
  });
  console.log(`[S4-CHK-01] POST /api/payment/create-order -> HTTP ${rzpOrder.status} (Expected 404: endpoint not implemented)`);

  const rzpVerify = await reqJson(baseUrl, "POST", "/api/payment/verify", {
    orderId: "order_test_1",
    paymentId: "pay_test_1",
    signature: "sig_test_1",
  });
  console.log(`[S4-CHK-02] POST /api/payment/verify -> HTTP ${rzpVerify.status} (Expected 404: endpoint not implemented)`);

  const rzpWebhook = await reqJson(baseUrl, "POST", "/api/payment/webhook", {
    event: "payment.captured",
  });
  console.log(`[S4-CHK-03] POST /api/payment/webhook -> HTTP ${rzpWebhook.status} (Expected 404: webhook handler not implemented)`);

  const manualPay = await reqJson(baseUrl, "GET", "/api/admin/manual-payments");
  console.log(`[S4-CHK-04] GET /api/admin/manual-payments -> HTTP ${manualPay.status}, body=${JSON.stringify(manualPay.data)}`);

  const payout = await reqJson(baseUrl, "POST", `/api/admin/complete-payout/${eventId}`);
  console.log(`[S4-CHK-05] POST /api/admin/complete-payout/:eventId -> HTTP ${payout.status}, body=${JSON.stringify(payout.data)}`);

  const evtReg = await reqJson(baseUrl, "POST", `/api/events/${eventId}/register`, {
    studentId: regUser.data?.user?._id,
    externalEmail: "student.verify@mnnit.ac.in",
    externalName: "Test Student",
  });
  console.log(`[S4-CHK-06] POST /api/events/:id/register -> HTTP ${evtReg.status}, body=${JSON.stringify(evtReg.data)}`);
  console.log(`            Has ticketPdf? ${Boolean(evtReg.data?.ticketPdf)} | Has verificationHash? ${Boolean(evtReg.data?.verificationHash)} | qrCode=${evtReg.data?.qrCode}`);

  // 2. Sprint 5 Checks
  console.log("\n--- SPRINT 5 VERIFICATION (WebSocket Server, Notifications, QR Scanner) ---");
  const notifGet = await reqJson(baseUrl, "GET", "/api/notifications");
  console.log(`[S5-CHK-01] GET /api/notifications -> HTTP ${notifGet.status} (Expected 404: route not implemented)`);

  const notifRead = await reqJson(baseUrl, "PUT", "/api/notifications/read-all");
  console.log(`[S5-CHK-02] PUT /api/notifications/read-all -> HTTP ${notifRead.status} (Expected 404: route not implemented)`);

  const socketPoll = await reqJson(baseUrl, "GET", "/socket.io/?EIO=4&transport=polling");
  console.log(`[S5-CHK-03] GET /socket.io/?EIO=4&transport=polling -> HTTP ${socketPoll.status} (Expected 404: no Socket.IO server attached)`);

  const qrVerify = await reqJson(baseUrl, "POST", `/api/events/${eventId}/verify-qr`, {
    qrCode: "SAMPLE_QR_CODE",
  });
  console.log(`[S5-CHK-04] POST /api/events/:id/verify-qr -> HTTP ${qrVerify.status} (Expected 404: QR scanner backend endpoint not implemented)`);

  console.log("\n=========================================================");
  console.log("  VERIFICATION COMPLETE                                  ");
  console.log("=========================================================");
} finally {
  if (server) server.close();
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  if (mongod) await mongod.stop();
}
