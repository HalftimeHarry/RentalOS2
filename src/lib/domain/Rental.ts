import { UtilityCollection } from './UtilityCollection';

export type LeaseStatus = 'active' | 'upcoming' | 'expired' | 'month_to_month';

export class Rental {
	id: string;
	propertyName: string;
	address: string;
	city: string;
	state: string;
	postalCode: string;
	status: 'active' | 'inactive' | 'maintenance';
	availability: 'available' | 'occupied' | 'unavailable';
	bedrooms: number;
	bathrooms: number;
	tenantFirstName: string;
	tenantLastName: string;
	tenantEmail: string;
	tenantPhone: string;
	emergencyContactName: string;
	emergencyContactPhone: string;
	leaseStartDate: string;
	leaseEndDate: string;
	monthlyRent: number;
	securityDeposit: number;
	rentDueDay: number;
	rentDue: string;
	leaseStatus: LeaseStatus;
	important_docs: string[];
	utilityCollections: UtilityCollection[];
	notes: string;
	created: string;
	updated: string;

	constructor(
		data: Omit<Partial<Rental>, 'utilityCollections'> & {
			rate?: number;
			utilityCollections?: Partial<UtilityCollection>[];
		} = {}
	) {
		this.id = data.id ?? '';
		this.propertyName = data.propertyName ?? '';
		this.address = data.address ?? '';
		this.city = data.city ?? '';
		this.state = data.state ?? '';
		this.postalCode = data.postalCode ?? '';
		this.status = data.status ?? 'active';
		this.availability = data.availability ?? 'available';
		this.bedrooms = data.bedrooms ?? 0;
		this.bathrooms = data.bathrooms ?? 0;
		this.tenantFirstName = data.tenantFirstName ?? '';
		this.tenantLastName = data.tenantLastName ?? '';
		this.tenantEmail = data.tenantEmail ?? '';
		this.tenantPhone = data.tenantPhone ?? '';
		this.emergencyContactName = data.emergencyContactName ?? '';
		this.emergencyContactPhone = data.emergencyContactPhone ?? '';
		this.leaseStartDate = data.leaseStartDate ?? '';
		this.leaseEndDate = data.leaseEndDate ?? '';
		this.monthlyRent = data.monthlyRent ?? data.rate ?? 0;
		this.securityDeposit = data.securityDeposit ?? 0;
		this.rentDueDay = data.rentDueDay ?? 1;
		this.rentDue = data.rentDue ?? '';
		this.leaseStatus = data.leaseStatus ?? 'upcoming';
		this.important_docs = data.important_docs ?? [];
		this.utilityCollections =
			data.utilityCollections?.map((item) => new UtilityCollection(item)) ?? [];
		this.notes = data.notes ?? '';
		this.created = data.created ?? '';
		this.updated = data.updated ?? '';
	}

	getFullAddress(): string {
		return [this.address, this.city, this.state, this.postalCode].filter(Boolean).join(', ');
	}

	getTenantFullName(): string {
		return (
			[this.tenantFirstName, this.tenantLastName].filter(Boolean).join(' ') || 'No tenant assigned'
		);
	}

	isLeaseActive(): boolean {
		return this.leaseStatus === 'active';
	}
}
