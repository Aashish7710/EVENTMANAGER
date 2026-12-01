import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

import authRoutes from "../routers/auth.js";
import eventRoutes from "../routers/event.js";
import clubRoutes from "../routers/club.js";
import adminRoutes from "../routers/admin.js";
import Event from "../models/event.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
process.env.NODE_ENV = "test";
const app = express();
app.use(express.json({ limit: "10mb" }));
app.use(cookieParser());
app.use("/api/auth", authRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/clubs", clubRoutes);
app.use("/api/admin", adminRoutes);

function stats(latencies) {
  const sorted = [...latencies].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
  return {
    count: sorted.length,
    minMs: Number(sorted[0].toFixed(2)),
    meanMs: Number((sum / sorted.length).toFixed(2)),
    p50Ms: Number(pct(50).toFixed(2)),
    p95Ms: Number(pct(95).toFixed(2)),
    p99Ms: Number(pct(99).toFixed(2)),
    maxMs: Number(sorted[sorted.length - 1].toFixed(2)),
  };
}

async function runPool(tasks, concurrency) {
  const results = new Array(tasks.length);
  let idx = 0;
  const t0 = performance.now();
  async function worker() {
    while (true) {
      const i = idx++;
      if (i >= tasks.length) break;
      results[i] = await tasks[i](i);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  const totalMs = performance.now() - t0;
  return { results, totalMs };
}

let mongod;
let server;

try {
  console.log("=========================================================");
  console.log("  EVENTMANAGER - SPRINT 6 LIVE LOAD TESTING HARNESS      ");
  console.log("=========================================================");
  console.log(`Timestamp: ${new Date().toISOString()}`);

  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri(), { dbName: "eventmanager_loadtest" });

  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  console.log(`Target Server: ${baseUrl}\n`);

  // Seed 10 events for catalog read benchmark
  for (let i = 1; i <= 10; i++) {
  const res = await fetch(`${baseUrl}/api/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: `Load Test Event ${i}`,
      venue: `Auditorium ${i}`,
      startTime: new Date(Date.now() + i * 86400000).toISOString(),
      endTime: new Date(Date.now() + i * 86400000 + 7200000).toISOString(),
      totalSeats: 100,
      clubName: "Technical Society",
    }),
  });

  if (!res.ok) {
    throw new Error(`Event seeding failed: HTTP ${res.status}`);
  }

  await res.json();
}

if (await Event.countDocuments() !== 10) {
  throw new Error("Expected 10 seeded events");
}

  const report = {
    timestamp: new Date().toISOString(),
    nodeVersion: process.version,
    catalogReadBenchmarks: [],
    registrationBursts: [],
    duplicateBurstTest: null,
  };

  // Phase 1: Catalog Read Bursts (GET /api/events)
  for (const concurrency of [10, 25, 50]) {
    const totalRequests = 150;
    const tasks = Array.from({ length: totalRequests }, () => async () => {
      const s = performance.now();
      const r = await fetch(`${baseUrl}/api/events`);
      await r.arrayBuffer();
      return { status: r.status, ms: performance.now() - s };
    });
    const { results, totalMs } = await runPool(tasks, concurrency);
    const lats = results.map((r) => r.ms);
    const okCount = results.filter((r) => r.status === 200).length;
    const summary = {
      endpoint: "GET /api/events",
      concurrency,
      totalRequests,
      okCount,
      errorCount: totalRequests - okCount,
      totalDurationMs: Number(totalMs.toFixed(2)),
      throughputRps: Number(((totalRequests / totalMs) * 1000).toFixed(2)),
      latency: stats(lats),
    };
    report.catalogReadBenchmarks.push(summary);
    console.log(`[READ BURST c=${concurrency}] ${totalRequests} reqs in ${summary.totalDurationMs}ms | ${summary.throughputRps} req/s | p50=${summary.latency.p50Ms}ms p95=${summary.latency.p95Ms}ms p99=${summary.latency.p99Ms}ms | ok=${okCount}/${totalRequests}`);
  }

  // Phase 2: Registration Burst Tests (POST /api/events/:id/register)
  for (const cfg of [
    { label: "Sequential Baseline (20 reqs, c=1, seats=10)", totalRequests: 20, concurrency: 1, totalSeats: 10 },
    { label: "Moderate Burst (30 reqs, c=10, seats=15)", totalRequests: 30, concurrency: 10, totalSeats: 15 },
    { label: "High Burst (60 reqs, c=30, seats=20)", totalRequests: 60, concurrency: 30, totalSeats: 20 },
  ]) {
    const createRes = await fetch(`${baseUrl}/api/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: `Burst Event ${cfg.concurrency}c`,
        venue: "MP Hall",
        startTime: new Date(Date.now() + 86400000).toISOString(),
        endTime: new Date(Date.now() + 90000000).toISOString(),
        totalSeats: cfg.totalSeats,
        clubName: "CC Club",
      }),
    });
    const evt = await createRes.json();

if (!createRes.ok || !evt._id) {
  throw new Error(`Burst event creation failed: HTTP ${createRes.status}`);
}

const eventId = evt._id;

    const tasks = Array.from({ length: cfg.totalRequests }, (_, i) => async () => {
      const s = performance.now();
      const res = await fetch(`${baseUrl}/api/events/${eventId}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: new mongoose.Types.ObjectId().toString(),
          externalEmail: `burst_${cfg.concurrency}_${i}@mnnit.ac.in`,
          externalName: `Student ${i}`,
        }),
      });
      const body = await res.json();
      return { status: res.status, regStatus: body?.status, message: body?.message, ms: performance.now() - s };
    });

    const { results, totalMs } = await runPool(tasks, cfg.concurrency);
    const persisted = await Event.findById(eventId).lean();
    const statusCounts = {};
    let registeredResponses = 0;
    let waitlistedResponses = 0;
    let versionErrors = 0;
    for (const r of results) {
      statusCounts[r.status] = (statusCounts[r.status] || 0) + 1;
      if (r.regStatus === "REGISTERED") registeredResponses++;
      if (r.regStatus === "WAITLISTED") waitlistedResponses++;
      if (r.message && r.message.includes("No matching document found")) versionErrors++;
    }

    const summary = {
      label: cfg.label,
      totalSeats: cfg.totalSeats,
      totalRequests: cfg.totalRequests,
      concurrency: cfg.concurrency,
      totalDurationMs: Number(totalMs.toFixed(2)),
      throughputRps: Number(((cfg.totalRequests / totalMs) * 1000).toFixed(2)),
      statusCounts,
      registeredResponses,
      waitlistedResponses,
      versionErrors,
      persistedRegisteredCount: persisted.registeredCount,
      persistedRegistrationsLen: persisted.registrations.length,
      persistedRegisteredDocs: persisted.registrations.filter((r) => r.status === "REGISTERED").length,
      persistedWaitlistedDocs: persisted.registrations.filter((r) => r.status === "WAITLISTED").length,
      overbooked: persisted.registrations.filter(
  (r) => r.status === "REGISTERED"
).length > cfg.totalSeats,
      latency: stats(results.map((r) => r.ms)),
    };
    report.registrationBursts.push(summary);
    console.log(`\n[REG BURST: ${cfg.label}]`);
    console.log(`  Duration=${summary.totalDurationMs}ms | Throughput=${summary.throughputRps} req/s | HTTP=${JSON.stringify(statusCounts)}`);
    console.log(`  Latency: min=${summary.latency.minMs} mean=${summary.latency.meanMs} p50=${summary.latency.p50Ms} p95=${summary.latency.p95Ms} max=${summary.latency.maxMs} ms`);
    console.log(`  Responses: REGISTERED=${registeredResponses}, WAITLISTED=${waitlistedResponses}, MongooseVersionErrors=${versionErrors}`);
    console.log(`  DB State: totalSeats=${cfg.totalSeats}, persistedRegisteredCount=${summary.persistedRegisteredCount}, registrations.length=${summary.persistedRegistrationsLen}, overbooked=${summary.overbooked}`);
  }

  // Phase 3: Duplicate Registration Race Condition Test (10 concurrent identical requests)
  const dupEvtRes = await fetch(`${baseUrl}/api/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: "Duplicate Race Test Event",
      venue: "CC Lab",
      startTime: new Date(Date.now() + 86400000).toISOString(),
      endTime: new Date(Date.now() + 90000000).toISOString(),
      totalSeats: 50,
      clubName: "CC Club",
    }),
  });
  const dupEvt = await dupEvtRes.json();

if (!dupEvtRes.ok || !dupEvt._id) {
  throw new Error(`Duplicate test setup failed: HTTP ${dupEvtRes.status}`);
}
  const sameStudentId = new mongoose.Types.ObjectId().toString();
  const dupTasks = Array.from({ length: 10 }, () => async () => {
    const s = performance.now();
    const res = await fetch(`${baseUrl}/api/events/${dupEvt._id}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentId: sameStudentId,
        externalEmail: "same.student@mnnit.ac.in",
        externalName: "Same Student",
      }),
    });
    const body = await res.json();
    return { status: res.status, message: body?.message, ms: performance.now() - s };
  });
  const dupRun = await runPool(dupTasks, 10);
  const dupPersisted = await Event.findById(dupEvt._id).lean();
  report.duplicateBurstTest = {
    concurrency: 10,
    totalRequests: 10,
    http200Count: dupRun.results.filter((r) => r.status === 200).length,
    http400Count: dupRun.results.filter((r) => r.status === 400).length,
    http500Count: dupRun.results.filter((r) => r.status === 500).length,
    persistedRegistrationsLen: dupPersisted.registrations.length,
    persistedRegisteredCount: dupPersisted.registeredCount,
  };
  console.log(`\n[DUPLICATE RACE BURST c=10] HTTP 200=${report.duplicateBurstTest.http200Count}, HTTP 400=${report.duplicateBurstTest.http400Count}, HTTP 500=${report.duplicateBurstTest.http500Count}, DB registrations.length=${report.duplicateBurstTest.persistedRegistrationsLen}`);

  fs.writeFileSync(path.join(__dirname, "load_test_results.json"), JSON.stringify(report, null, 2));
  console.log("\nSaved structured results to load_test_results.json");
} finally {
  if (server) server.close();
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  if (mongod) await mongod.stop();
}
