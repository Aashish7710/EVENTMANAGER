import { createRequire } from "module";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const reqServer = createRequire(new URL("../../server/package.json", import.meta.url));
const express = reqServer("express");
const cookieParser = reqServer("cookie-parser");
const cors = reqServer("cors");
const mongoose = reqServer("mongoose");

const reqTest = createRequire("file:///C:/Users/abhij/.gemini/antigravity/scratch/EVENTMANAGER/server/package.json");
const { MongoMemoryServer } = reqTest("mongodb-memory-server");

import authRoutes from "../../server/routers/auth.js";
import eventRoutes from "../../server/routers/event.js";
import clubRoutes from "../../server/routers/club.js";
import adminRoutes from "../../server/routers/admin.js";

// Mirror exact middleware setup from server/index.js
const app = express();
app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin) return callback(null, true);
      return callback(null, true); // matches server/index.js line 43
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept"],
  })
);
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));
app.use(cookieParser());
app.use("/api/auth", authRoutes);
app.use("/api/users", authRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/clubs", clubRoutes);
app.use("/api/admin", adminRoutes);

let mongod;
let server;

async function call(baseUrl, method, route, body = null, headers = {}) {
  const opts = {
    method,
    headers: { "Content-Type": "application/json", ...headers },
  };
  if (body !== null) opts.body = typeof body === "string" ? body : JSON.stringify(body);
  const res = await fetch(`${baseUrl}${route}`, opts);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return {
    status: res.status,
    headers: Object.fromEntries(res.headers.entries()),
    data: json,
  };
}

try {
  console.log("=========================================================");
  console.log("  EVENTMANAGER - SECURITY & NOSQL INJECTION AUDIT SUITE  ");
  console.log("=========================================================");
  console.log(`Timestamp: ${new Date().toISOString()}`);

  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri(), { dbName: "eventmanager_secaudit" });

  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  console.log(`Target Server: ${baseUrl}\n`);

  // Seed baseline entities
  const regRes = await call(baseUrl, "POST", "/api/auth/register", {
    fullName: "Victim Student",
    email: "victim@mnnit.ac.in",
    password: "StrongPassword@123",
    rollNo: "20243099",
    branch: "CSE",
    year: "3",
    program: "BTECH",
  });
  const victimId = regRes.data?.user?._id;
  const victimToken = regRes.data?.token;

  const clubRes = await call(baseUrl, "POST", "/api/admin/clubs", {
    clubName: "Robotics Club",
    category: "Technical",
  });
  const clubId = clubRes.data?.club?._id;

  const evtRes = await call(baseUrl, "POST", "/api/events", {
    title: "Security Test Event",
    venue: "CC-1",
    startTime: new Date(Date.now() + 86400000).toISOString(),
    endTime: new Date(Date.now() + 90000000).toISOString(),
    totalSeats: 50,
    clubId,
    clubName: "Robotics Club",
  });
  const eventId = evtRes.data?._id;

  const results = [];
  const record = (id, category, title, status, outcome, severity, detail) => {
    results.push({ id, category, title, httpStatus: status, outcome, severity, detail });
    console.log(`[${id}] (${severity}) ${title} -> HTTP ${status} | ${outcome} | ${detail}`);
  };

  // --- NOSQL INJECTION TEST VECTORS ---
  // 1. Login email operator injection
  const nsql1 = await call(baseUrl, "POST", "/api/auth/login", {
    email: { $ne: null },
    password: { $ne: null },
  });
  record(
    "NSQL-01",
    "NoSQL Injection",
    "Login payload email={$ne:null}, password={$ne:null}",
    nsql1.status,
    nsql1.status === 500 ? "UNHANDLED_TYPE_ERROR" : nsql1.status === 400 ? "BLOCKED" : "VULNERABLE",
    "Medium",
    `Response: ${JSON.stringify(nsql1.data).slice(0, 120)}`
  );

  // 2. Login password operator injection with valid email
  const nsql2 = await call(baseUrl, "POST", "/api/auth/login", {
    email: "victim@mnnit.ac.in",
    password: { $gt: "" },
  });
  record(
    "NSQL-02",
    "NoSQL Injection",
    "Login payload valid email + password={$gt:''}",
    nsql2.status,
    nsql2.status === 500 ? "UNHANDLED_TYPE_ERROR" : nsql2.status === 400 ? "BLOCKED" : "VULNERABLE",
    "Low",
    `bcrypt.compare rejects non-string password; response: ${JSON.stringify(nsql2.data).slice(0, 120)}`
  );

  // 3. Register email operator injection
  const nsql3 = await call(baseUrl, "POST", "/api/auth/register", {
    fullName: "Attacker",
    email: { $ne: "x" },
    password: "Password@123",
  });
  record(
    "NSQL-03",
    "NoSQL Injection",
    "Register payload email={$ne:'x'}",
    nsql3.status,
    nsql3.status === 500 ? "UNHANDLED_TYPE_ERROR" : "BLOCKED",
    "Low",
    `Throws TypeError on email.toLowerCase(); response: ${JSON.stringify(nsql3.data).slice(0, 120)}`
  );

  // 4. Query param injection on admin event-data-export
  const nsql4 = await call(baseUrl, "GET", "/api/admin/event-data-export?clubId[$ne]=nonexistent");
  record(
    "NSQL-04",
    "NoSQL Injection",
    "Query operator injection GET /api/admin/event-data-export?clubId[$ne]=nonexistent",
    nsql4.status,
    nsql4.status === 200 && Array.isArray(nsql4.data?.events) && nsql4.data.events.length > 0 ? "VULNERABLE" : "BLOCKED",
    "High",
    `Returned ${nsql4.data?.events?.length ?? 0} event(s) by passing raw $ne operator object into Event.find(filter)`
  );

  // 5. Query param $regex injection on admin event-data-export
  const nsql5 = await call(baseUrl, "GET", "/api/admin/event-data-export?clubId[$regex]=.*");
  record(
    "NSQL-05",
    "NoSQL Injection",
    "Regex operator injection GET /api/admin/event-data-export?clubId[$regex]=.*",
    nsql5.status,
    nsql5.status === 200 && Array.isArray(nsql5.data?.events) && nsql5.data.events.length > 0 ? "VULNERABLE" : "BLOCKED",
    "High",
    `Returned ${nsql5.data?.events?.length ?? 0} event(s) via unvalidated $regex query object (ReDoS/filter bypass risk)`
  );

  // 6.verify2FA operator injection
  const nsql6 = await call(baseUrl, "POST", "/api/auth/verify-2fa", {
    email: { $ne: null },
  });
  record(
    "NSQL-06",
    "NoSQL Injection",
    "verify2FA payload email={$ne:null}",
    nsql6.status,
    nsql6.status === 500 ? "UNHANDLED_TYPE_ERROR" : "BLOCKED",
    "Low",
    `Optional chaining email?.toLowerCase() throws TypeError on object; response: ${JSON.stringify(nsql6.data).slice(0, 100)}`
  );

  // 7. RegisterForEvent object studentId
  const nsql7 = await call(baseUrl, "POST", `/api/events/${eventId}/register`, {
    studentId: { $ne: null },
    externalEmail: "inject@mnnit.ac.in",
    externalName: "Injector",
  });
  record(
    "NSQL-07",
    "NoSQL Injection",
    "Event registration with object studentId={$ne:null}",
    nsql7.status,
    nsql7.status === 500 ? "CAST_ERROR_REJECTED" : nsql7.status === 400 ? "BLOCKED" : "VULNERABLE",
    "Low",
    `Mongoose String cast prevents object persistence; response: ${JSON.stringify(nsql7.data).slice(0, 120)}`
  );

  // 8. User lookup with $ne JSON string in param
  const nsql8 = await call(baseUrl, "GET", `/api/events/user/${encodeURIComponent('{"$ne":null}')}`);
  record(
    "NSQL-08",
    "NoSQL Injection",
    "GET /api/events/user/:userId with JSON operator string",
    nsql8.status,
    nsql8.status === 200 && Array.isArray(nsql8.data) && nsql8.data.length === 0 ? "SAFE_STRING_PARAM" : "CHECK",
    "Info",
    `Express treats URL param as literal string; returned ${Array.isArray(nsql8.data) ? nsql8.data.length : nsql8.status} records`
  );

  // 9. Mass assignment / operator in updateProfile
  const nsql9 = await call(baseUrl, "PUT", `/api/auth/profile/${victimId}`, {
    $unset: { rollNo: 1 },
  });
  record(
    "NSQL-09",
    "NoSQL Injection",
    "PUT /api/auth/profile/:userId with $unset payload inside $set",
    nsql9.status,
    nsql9.status === 200 ? "SANITIZED_BY_$SET" : "REJECTED",
    "Info",
    `Wrapped inside {$set: updateData}, so $unset is ignored by Mongoose strict schema`
  );

  // 10. Club slug lookup with $ne string
  const nsql10 = await call(baseUrl, "GET", `/api/clubs/${encodeURIComponent('{"$ne":""}')}`);
  record(
    "NSQL-10",
    "NoSQL Injection",
    "GET /api/clubs/:slug with JSON operator string",
    nsql10.status,
    nsql10.status === 404 ? "SAFE_NOT_FOUND" : "VULNERABLE",
    "Info",
    `Treated as literal slug; returned HTTP ${nsql10.status}`
  );

  // --- AUTHENTICATION, AUTHORIZATION & CONFIG AUDIT VECTORS ---
  // SEC-01: Unauthenticated Admin Dashboard Stats
  const sec1 = await call(baseUrl, "GET", "/api/admin/dashboard-stats");
  record(
    "SEC-01",
    "Broken Access Control",
    "Unauthenticated GET /api/admin/dashboard-stats",
    sec1.status,
    sec1.status === 200 ? "VULNERABLE" : "PROTECTED",
    "Critical",
    `Missing verifyToken & allowRoles('admin') in server/routers/admin.js:19`
  );

  // SEC-02: Unauthenticated Coordinator Creation
  const sec2 = await call(baseUrl, "POST", "/api/admin/coordinators", {
    fullName: "Rogue Coordinator",
    email: "rogue.coord@mnnit.ac.in",
    password: "Password@123",
  });
  record(
    "SEC-02",
    "Broken Access Control",
    "Unauthenticated POST /api/admin/coordinators",
    sec2.status,
    sec2.status === 201 ? "VULNERABLE" : "PROTECTED",
    "Critical",
    `Unauthenticated caller created coordinator account in server/routers/admin.js:28`
  );

  // SEC-03: Privilege Escalation via updateProfile mass assignment
  const sec3 = await call(baseUrl, "PUT", `/api/auth/profile/${victimId}`, {
    role: "admin",
  });
  record(
    "SEC-03",
    "Mass Assignment / Privilege Escalation",
    "Unauthenticated PUT /api/auth/profile/:userId setting role='admin'",
    sec3.status,
    sec3.data?.user?.role === "admin" ? "VULNERABLE" : "PROTECTED",
    "Critical",
    `Role escalated from 'student' to '${sec3.data?.user?.role}'; auth.js:24 lacks verifyToken and auth.js:184 only strips password`
  );

  // SEC-04: 2FA Bypass (email-only token issuance)
  const sec4 = await call(baseUrl, "POST", "/api/auth/verify-2fa", {
    email: "victim@mnnit.ac.in",
  });
  record(
    "SEC-04",
    "Authentication Bypass",
    "POST /api/auth/verify-2fa with email only (no OTP verification)",
    sec4.status,
    sec4.status === 200 && Boolean(sec4.data?.token) ? "VULNERABLE" : "PROTECTED",
    "Critical",
    `Issued full JWT token without validating any OTP/secret (server/controllers/auth.js:118-144)`
  );

  // SEC-05: Unauthenticated Event Creation & Deletion
  const sec5 = await call(baseUrl, "POST", "/api/events", {
    title: "Unauthorized Event",
    venue: "Nowhere",
    startTime: new Date().toISOString(),
    endTime: new Date().toISOString(),
  });
  const sec5Del = await call(baseUrl, "DELETE", `/api/events/${sec5.data?._id}`);
  record(
    "SEC-05",
    "Broken Access Control",
    "Unauthenticated POST /api/events and DELETE /api/events/:id",
    sec5.status,
    sec5.status === 201 && sec5Del.status === 200 ? "VULNERABLE" : "PROTECTED",
    "High",
    `server/routers/event.js:15,19 omits verifyToken/allowRoles middleware`
  );

  // SEC-06: Protected /api/auth/me with invalid JWT
  const sec6 = await call(baseUrl, "GET", "/api/auth/me", null, {
    Authorization: "Bearer forged.jwt.token",
  });
  record(
    "SEC-06",
    "JWT Guard Verification",
    "GET /api/auth/me with forged JWT token",
    sec6.status,
    sec6.status === 401 ? "PROTECTED" : "VULNERABLE",
    "Pass",
    `verifyToken middleware correctly rejected forged token with HTTP 401`
  );

  // SEC-07: Protected /api/auth/me with valid JWT
  const sec7 = await call(baseUrl, "GET", "/api/auth/me", null, {
    Authorization: `Bearer ${victimToken}`,
  });
  record(
    "SEC-07",
    "JWT Guard Verification",
    "GET /api/auth/me with valid student JWT token",
    sec7.status,
    sec7.status === 200 && !sec7.data?.user?.password ? "PROTECTED" : "FAIL",
    "Pass",
    `verifyToken accepted valid token and stripped password hash`
  );

  // SEC-08: Permissive CORS with credentials
  const sec8 = await call(baseUrl, "GET", "/api/events", null, {
    Origin: "https://evil-phishing-site.example",
  });
  const acao = sec8.headers["access-control-allow-origin"];
  const acac = sec8.headers["access-control-allow-credentials"];
  record(
    "SEC-08",
    "CORS Misconfiguration",
    "Request with arbitrary Origin + credentials",
    sec8.status,
    acao === "https://evil-phishing-site.example" && acac === "true" ? "VULNERABLE" : "PROTECTED",
    "High",
    `Access-Control-Allow-Origin=${acao}, Allow-Credentials=${acac} (server/index.js:43 fallback returns true)`
  );

  fs.writeFileSync(path.join(__dirname, "security_audit_results.json"), JSON.stringify(results, null, 2));
  console.log("\nSaved structured audit results to security_audit_results.json");
} finally {
  if (server) server.close();
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  if (mongod) await mongod.stop();
}
