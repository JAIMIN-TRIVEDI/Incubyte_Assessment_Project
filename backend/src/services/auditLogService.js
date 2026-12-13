import prisma from "../config/database.js";

/**
 * Records an administrative action in AdminAuditLog.
 * Never throws so that audit logging failures cannot break the primary operation.
 */
export async function recordAdminAuditLog({
  adminId,
  action,
  entityType,
  entityId = null,
  details = null,
  ipAddress = null,
}) {
  if (!adminId || !action || !entityType) {
    return null;
  }

  try {
    return await prisma.adminAuditLog.create({
      data: {
        adminId,
        action: String(action).slice(0, 100),
        entityType: String(entityType).slice(0, 100),
        entityId: entityId ? String(entityId).slice(0, 100) : null,
        details: details ?? undefined,
        ipAddress: ipAddress ? String(ipAddress).slice(0, 45) : null,
      },
    });
  } catch (error) {
    console.error("[AuditLog] Failed to record admin audit log:", error.message);
    return null;
  }
}
