import { prisma } from "../config/prisma";
import { Partner } from "../generated/prisma/client";

// Contact details and the private pitch are for the core team, not the public list.
const PUBLIC_OMIT = {
  logoPublicId: true,
  email: true,
  partnershipReason: true,
} as const;

async function findAllPartners() {
  return prisma.partner.findMany({
    orderBy: { name: "asc" },
    omit: PUBLIC_OMIT,
  });
}

async function addPartner(
  partnerData: Omit<Partner, "id" | "createdAt" | "updatedAt">,
) {
  return prisma.partner.create({ data: partnerData });
}

async function findPartnerById(id: string) {
  return prisma.partner.findUnique({
    where: { id },
    omit: PUBLIC_OMIT,
  });
}

async function findPartnerByIdInternal(id: string) {
  return prisma.partner.findUnique({ where: { id } });
}

async function updatePartner(
  id: string,
  partnerData: Partial<Omit<Partner, "id" | "createdAt" | "updatedAt">>,
) {
  return prisma.partner.update({ where: { id }, data: partnerData });
}

async function deletePartner(id: string) {
  return prisma.partner.delete({ where: { id } });
}

export default {
  findAllPartners,
  addPartner,
  findPartnerById,
  findPartnerByIdInternal,
  updatePartner,
  deletePartner,
};
