/**
 * Role-Based Access Control (RBAC) Middleware
 * Restricts route access to specified system roles.
 * @param  {...string} allowedRoles - e.g. 'SUPER_ADMIN', 'HOSPITAL_ADMIN', 'DOCTOR', 'STAFF', 'PATIENT'
 */
export function requireRole(...allowedRoles) {
  const roles = allowedRoles.flat();
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required prior to authorization check',
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_ROLE',
        message: `Access denied: Role "${req.user.role}" is not authorized for this resource. Required: [${roles.join(', ')}]`,
      });
    }

    next();
  };
}

/**
 * Hospital-Level Multi-Tenant Data Isolation Middleware
 * Enforces that non-Super-Admin users can only access records belonging to their assigned hospital.
 */
export function requireHospitalTenant(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required',
    });
  }

  // Super Admin possesses global platform oversight
  if (req.user.role === 'SUPER_ADMIN') {
    return next();
  }

  // Target hospital specified via header, query param, route param, or body
  const targetHospitalId = parseInt(
    req.headers['x-hospital-id'] ||
    req.params.hospitalId ||
    req.query.hospitalId ||
    req.body.hospitalId,
    10
  );

  // If a specific target hospital is requested, verify tenant match
  if (targetHospitalId && targetHospitalId !== req.user.hospitalId) {
    return res.status(403).json({
      success: false,
      code: 'TENANT_ISOLATION_VIOLATION',
      message: 'Hospital data isolation violation: You cannot access or modify records of another hospital tenant.',
    });
  }

  // Ensure hospital-scoped user has a valid hospital_id
  if (!req.user.hospitalId) {
    return res.status(403).json({
      success: false,
      message: 'User is not assigned to any hospital tenant',
    });
  }

  next();
}

