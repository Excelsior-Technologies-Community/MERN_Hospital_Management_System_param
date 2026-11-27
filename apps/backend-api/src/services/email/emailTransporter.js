import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';

let customTransporter = null;
let sentMailLog = [];

/**
 * Returns the active nodemailer transport instance.
 * In TEST mode or when custom mock is set, uses a mock/json transport.
 */
export function getTransporter() {
  if (customTransporter) {
    return customTransporter;
  }

  // If in TEST mode (and not forcing real SMTP) or SMTP user is not configured, fallback to JSON/mock transport
  if ((process.env.NODE_ENV === 'test' && !process.env.SMTP_FORCE_REAL) || !env.SMTP.USER) {
    customTransporter = nodemailer.createTransport({
      jsonTransport: true,
    });
    return customTransporter;
  }

  // Standard production/dev SMTP configuration
  customTransporter = nodemailer.createTransport({
    host: env.SMTP.HOST,
    port: env.SMTP.PORT,
    secure: env.SMTP.SECURE,
    auth: {
      user: env.SMTP.USER,
      pass: env.SMTP.PASS,
    },
    tls: {
      rejectUnauthorized: false,
    },
    pool: true,
    maxConnections: 5,
    maxMessages: 100,
  });

  return customTransporter;
}

/**
 * Overrides the transporter with a mock or custom test transport.
 * Used by automated testing suites.
 */
export function setMockTransport(mockTransport) {
  customTransporter = mockTransport;
}

/**
 * Clears custom transport and resets to default configuration.
 */
export function resetTransporter() {
  customTransporter = null;
  sentMailLog = [];
}

/**
 * Records sent email in the in-memory test log for test verification.
 */
export function recordSentMail(mailData) {
  sentMailLog.push(mailData);
}

/**
 * Retrieves in-memory test log of sent emails.
 */
export function getSentMailLog() {
  return [...sentMailLog];
}

/**
 * Clears in-memory test log.
 */
export function clearSentMailLog() {
  sentMailLog = [];
}

/**
 * Verifies SMTP connection health.
 * Safe to call; handles errors gracefully.
 */
export async function verifySmtpConnection() {
  try {
    const transporter = getTransporter();
    if (transporter.verify) {
      await transporter.verify();
    }
    return { success: true, message: 'SMTP connection verified successfully' };
  } catch (error) {
    return {
      success: false,
      message: `SMTP connection failed: ${error.message}`,
      error: error.message,
    };
  }
}
