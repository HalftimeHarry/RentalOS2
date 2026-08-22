import type { Property } from '$lib/domain/Property';
import type { MaintenanceRecord } from '$lib/domain/MaintenanceRecord';
import type { Rental } from '$lib/domain/Rental';

export type PropertyFiles = { images?: File[]; documents?: File[] };
export type ImageUpload = {
	title: string;
	description: string;
	imageType: string;
};
export type RenterDocumentUpload = { title: string; documentDate: string; notes: string };
export type ChildCollection =
	| 'payments'
	| 'expenses'
	| 'maintenance'
	| 'vendors'
	| 'utilities'
	| 'images'
	| 'documents'
	| 'leases';

export const addDaysToDate = (value: string, days: number) => {
	if (!value) return '';
	const date = new Date(`${value}T00:00:00`);
	if (Number.isNaN(date.getTime())) return value;
	date.setDate(date.getDate() + days);
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, '0');
	const day = String(date.getDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
};

export const buildUpcomingLeaseRecord = (
	property: Pick<Property, 'id' | 'rentalData'>,
	leaseStartDate: string
) => {
	const normalizedStartDate = leaseStartDate?.trim() || '';
	return {
		property: property.id,
		leaseStartDate: normalizedStartDate,
		leaseEndDate: addDaysToDate(normalizedStartDate, 90),
		monthlyRent: property.rentalData.monthlyRent ?? 0,
		securityDeposit: property.rentalData.securityDeposit ?? 0,
		rentDueDay: property.rentalData.rentDueDay ?? 1,
		leaseStatus: 'upcoming' as const,
		rentDue: normalizedStartDate,
		important_docs: ['credit_report', 'signed_lease', 'damage_report']
	};
};

export const sanitizeLeasePayload = (payload: Record<string, unknown>) => {
	const allowedKeys = new Set([
		'property',
		'leaseStartDate',
		'leaseEndDate',
		'monthlyRent',
		'securityDeposit',
		'rentDueDay',
		'leaseStatus',
		'rentDue',
		'important_docs'
	]);
	return Object.fromEntries(
		Object.entries(payload).filter(([key, value]) => allowedKeys.has(key) && value !== undefined)
	);
};

export const choosePrimaryLeaseRecord = <T extends { leaseStatus?: string; leaseStartDate?: string }>(
	leases: T[]
): T | undefined => {
	if (!leases.length) return undefined;
	const upcoming = leases.filter((lease) => (lease.leaseStatus ?? '').toLowerCase() === 'upcoming');
	if (upcoming.length) {
		return [...upcoming].sort((first, second) =>
			String(second.leaseStartDate ?? '').localeCompare(String(first.leaseStartDate ?? ''))
		)[0];
	}
	return [...leases].sort((first, second) =>
		String(second.leaseStartDate ?? '').localeCompare(String(first.leaseStartDate ?? ''))
	)[0];
};

export const resolveLeaseRecordToActivate = <
	T extends { id?: string; leaseStatus?: string; leaseStartDate?: string }
>(
	property: Pick<Property, 'rentalData'>,
	leases: T[]
): T | undefined => {
	if (!leases.length) return undefined;
	const selectedId = property.rentalData?.id;
	if (selectedId) {
		const selected = leases.find((lease) => String(lease.id ?? '') === String(selectedId));
		if (selected) return selected;
	}
	return choosePrimaryLeaseRecord(leases);
};

export const isLeaseMoveInReady = (leaseStatus?: string, leaseStartDate?: string) => {
	const normalizedStatus = (leaseStatus ?? '').toLowerCase();
	const normalizedDate = (leaseStartDate ?? '').trim();
	return normalizedStatus === 'active' ? Boolean(normalizedDate) : normalizedStatus === 'upcoming' && Boolean(normalizedDate);
};

export const canUploadDamageReport = (leaseStatus?: string) => {
	const normalizedStatus = (leaseStatus ?? '').toLowerCase();
	return normalizedStatus === 'active' || normalizedStatus === 'upcoming';
};

export abstract class PropertyRepository {
	abstract get(): Promise<Property>;
	abstract save(property: Property, files?: PropertyFiles): Promise<Property>;
	abstract uploadImage(propertyId: string, file: File, metadata: ImageUpload): Promise<void>;
	abstract updateImage(id: string, metadata: ImageUpload): Promise<void>;
	abstract saveMaintenance(
		propertyId: string,
		maintenance: MaintenanceRecord
	): Promise<MaintenanceRecord>;
	abstract createLease(propertyId: string, leaseData: Partial<Rental>): Promise<void>;
	abstract deleteChild(collection: ChildCollection, id: string): Promise<void>;
	abstract uploadRenterDocument(
		propertyId: string,
		userId: string,
		file: File,
		metadata: RenterDocumentUpload
	): Promise<string>;
	abstract uploadLeaseDocument(propertyId: string, userId: string, file: File): Promise<void>;
	abstract uploadSignedAgreement(documentId: string, agreement: File): Promise<void>;
	abstract uploadDamageReport(
		propertyId: string,
		userId: string,
		file: File,
		notes: string,
		metadata?: { title?: string; documentType?: string }
	): Promise<void>;
}
