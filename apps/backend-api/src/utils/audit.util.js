/**
 * Logs an account or security activity event into `account_activity_logs`.
 * Non-blocking: logs any error to console without interrupting business flow.
 */
export async function logActivity(pool, { hospitalId, userId, action, entityType, entityId, ip, userAgent, details }) {
  try {
    await pool.query(
      `INSERT INTO account_activity_logs (hospital_id, user_id, action, entity_type, entity_id, ip_address, user_agent, details_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        hospitalId || null,
        userId || null,
        action,
        entityType,
        entityId || null,
        ip || null,
        userAgent ? userAgent.substring(0, 255) : null,
        details ? JSON.stringify(details) : null,
      ]
    );
  } catch (err) {
    console.error('[Audit Log Error]:', err.message);
  }
}
