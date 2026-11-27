import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

/**
 * Signs a JWT token with user identity and tenant context.
 * @param {object} payload - { userId, email, role, hospitalId }
 * @returns {string} Signed JWT token
 */
export function signToken(payload) {
  return jwt.sign(payload, env.JWT.SECRET, {
    expiresIn: env.JWT.EXPIRES_IN,
  });
}

/**
 * Verifies a JWT token.
 * @param {string} token 
 * @returns {object} Decoded payload
 */
export function verifyToken(token) {
  return jwt.verify(token, env.JWT.SECRET);
}

