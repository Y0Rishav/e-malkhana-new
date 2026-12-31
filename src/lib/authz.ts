import { redirect } from "next/navigation";
import { z } from "zod";
import type { Prisma, Property, UserRole } from "@/generated/prisma/client";
import { getSessionUser, type SessionUser } from "./auth";
import { prisma } from "./db";
import { ForbiddenError, NotFoundError, UnauthorizedError } from "./api-response";

const uuidSchema = z.string().uuid();

export async function requirePageAuth(allowedRoles?: UserRole[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    redirect("/dashboard?error=unauthorized");
  }
  return user;
}

export async function requireApiAuth(allowedRoles?: UserRole[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new UnauthorizedError();
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    throw new ForbiddenError("Insufficient role permissions");
  }
  return user;
}

export function getScopedCaseWhere(user: SessionUser): Prisma.CaseWhereInput {
  if (user.role === "ADMIN") {
    return {};
  }
  if (user.role === "SHO") {
    return {
      OR: [
        { policeStationId: user.policeStationId },
        { reportingOfficerId: user.id },
        { reportedOfficerId: user.id },
        { properties: { some: { currentOfficerId: user.id } } },
      ],
    };
  }
  return {
    OR: [
      { reportingOfficerId: user.id },
      { reportedOfficerId: user.id },
      { properties: { some: { currentOfficerId: user.id } } },
    ],
  };
}

export function getScopedPropertyWhere(user: SessionUser): Prisma.PropertyWhereInput {
  if (user.role === "ADMIN") {
    return {};
  }
  if (user.role === "SHO") {
    return {
      OR: [
        { policeStationId: user.policeStationId },
        { currentOfficerId: user.id },
      ],
    };
  }
  return {
    currentOfficerId: user.id,
  };
}

export async function assertCanAccessCase(user: SessionUser, caseId: string) {
  if (!uuidSchema.safeParse(caseId).success) {
    throw new NotFoundError("Case not found");
  }
  const caseRecord = await prisma.case.findUnique({
    where: { id: caseId },
    include: {
      policeStation: true,
      reportingOfficer: {
        select: { id: true, fullName: true, officerId: true, role: true },
      },
      reportedOfficer: {
        select: { id: true, fullName: true, officerId: true, role: true },
      },
      properties: {
        select: { id: true, currentOfficerId: true },
      },
    },
  });

  if (!caseRecord) {
    throw new NotFoundError("Case not found");
  }

  if (user.role === "ADMIN") {
    return caseRecord;
  }

  const ownsPropertyInCase = caseRecord.properties.some((p) => p.currentOfficerId === user.id);
  const isCaseOfficer =
    caseRecord.reportingOfficerId === user.id || caseRecord.reportedOfficerId === user.id;

  if (user.role === "SHO") {
    if (caseRecord.policeStationId === user.policeStationId || isCaseOfficer || ownsPropertyInCase) {
      return caseRecord;
    }
    throw new ForbiddenError("Case belongs to another police station");
  }

  if (isCaseOfficer || ownsPropertyInCase) {
    return caseRecord;
  }

  throw new ForbiddenError("You do not have access to this case");
}

export async function assertCanAccessProperty(user: SessionUser, propertyId: string) {
  if (!uuidSchema.safeParse(propertyId).success) {
    throw new NotFoundError("Property not found");
  }
  const property = await prisma.property.findUnique({
    where: { id: propertyId },
    include: {
      policeStation: true,
      case: {
        select: {
          id: true,
          caseNumber: true,
          crimeNumber: true,
          crimeYear: true,
          status: true,
          reportingOfficerId: true,
          reportedOfficerId: true,
        },
      },
      seizingOfficer: {
        select: { id: true, fullName: true, officerId: true },
      },
      currentOfficer: {
        select: { id: true, fullName: true, officerId: true },
      },
    },
  });

  if (!property) {
    throw new NotFoundError("Property not found");
  }

  if (user.role === "ADMIN") {
    return property;
  }

  if (user.role === "SHO") {
    if (
      property.policeStationId === user.policeStationId ||
      property.currentOfficerId === user.id ||
      property.case?.reportingOfficerId === user.id ||
      property.case?.reportedOfficerId === user.id
    ) {
      return property;
    }
    throw new ForbiddenError("Property belongs to another police station");
  }

  if (
    property.currentOfficerId === user.id ||
    property.case?.reportingOfficerId === user.id ||
    property.case?.reportedOfficerId === user.id
  ) {
    return property;
  }

  throw new ForbiddenError("You do not have custody or access to this property");
}

export function assertCanMutateCustody(
  user: SessionUser,
  property: Pick<Property, "currentOfficerId" | "policeStationId" | "status">
) {
  if (property.status === "DISPOSED" || property.status === "RELEASED") {
    throw new ForbiddenError(`Custody movement blocked: property is already ${property.status}`);
  }
  if (user.role === "ADMIN") return;
  if (user.role === "SHO" && property.policeStationId === user.policeStationId) return;
  if (property.currentOfficerId === user.id) return;
  throw new ForbiddenError("Only the current custodian, station SHO, or Admin can log custody movement");
}

export function assertCanLinkProperty(
  user: SessionUser,
  property: Pick<Property, "currentOfficerId" | "policeStationId" | "caseId">
) {
  if (property.caseId !== null) {
    throw new ForbiddenError("Property is already linked to a case");
  }
  if (user.role === "ADMIN") return;
  if (user.role === "SHO" && property.policeStationId === user.policeStationId) return;
  if (property.currentOfficerId === user.id) return;
  throw new ForbiddenError("Only the current custodian, station SHO, or Admin can link this property");
}

export function assertCanDisposeProperty(
  user: SessionUser,
  property: Pick<Property, "policeStationId" | "status">
) {
  if (property.status === "DISPOSED") {
    throw new ForbiddenError("Property is already disposed");
  }
  if (user.role === "ADMIN") return;
  if (user.role === "SHO" && property.policeStationId === user.policeStationId) return;
  throw new ForbiddenError("Only State Admin or the station SHO can execute final property disposal");
}
