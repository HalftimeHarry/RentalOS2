export type PropertyStatus = 'active' | 'inactive' | 'maintenance';
export type AvailabilityStatus = 'available' | 'occupied' | 'unavailable';

import { Expense } from './Expense';
import { MaintenanceRecord } from './MaintenanceRecord';
import { Rental } from './Rental';
import { RentalDocument } from './RentalDocument';
import { RentalImage } from './RentalImage';
import { RentPayment } from './RentPayment';
import { Vendor } from './Vendor';

export class Property {
	id: string;
	name: string;
	address: string;
	city: string;
	state: string;
	postalCode: string;
	status: PropertyStatus;
	rate: number;
	availability: AvailabilityStatus;
	bedrooms: number;
	bathrooms: number;
	washerDryer: boolean;
	notes: string;
	created: string;
	updated: string;
	rentalData: Rental;
	payments: RentPayment[];
	expenses: Expense[];
	maintenance: MaintenanceRecord[];
	vendors: Vendor[];
	imagesMetadata: RentalImage[];
	documentsMetadata: RentalDocument[];

	constructor(
		data: Omit<
			Partial<Property>,
			| 'rentalData'
			| 'payments'
			| 'expenses'
			| 'maintenance'
			| 'vendors'
			| 'imagesMetadata'
			| 'documentsMetadata'
		> & {
			rentalData?: Partial<Rental>;
			payments?: Partial<RentPayment>[];
			expenses?: Partial<Expense>[];
			maintenance?: Partial<MaintenanceRecord>[];
			vendors?: Partial<Vendor>[];
			imagesMetadata?: Partial<RentalImage>[];
			documentsMetadata?: Partial<RentalDocument>[];
		} = {}
	) {
		this.id = data.id ?? '';
		this.name = data.name ?? '';
		this.address = data.address ?? '';
		this.city = data.city ?? '';
		this.state = data.state ?? '';
		this.postalCode = data.postalCode ?? '';
		this.status = data.status ?? 'active';
		this.rate = data.rate ?? 0;
		this.availability = data.availability ?? 'available';
		this.bedrooms = data.bedrooms ?? 0;
		this.bathrooms = data.bathrooms ?? 0;
		this.washerDryer = data.washerDryer ?? false;
		this.notes = data.notes ?? '';
		this.created = data.created ?? '';
		this.updated = data.updated ?? '';
		this.rentalData = new Rental({
			...data.rentalData,
			propertyName: data.rentalData?.propertyName ?? data.name
		});
		this.payments = data.payments?.map((item) => new RentPayment(item)) ?? [];
		this.expenses = data.expenses?.map((item) => new Expense(item)) ?? [];
		this.maintenance = data.maintenance?.map((item) => new MaintenanceRecord(item)) ?? [];
		this.vendors = data.vendors?.map((item) => new Vendor(item)) ?? [];
		this.imagesMetadata = data.imagesMetadata?.map((item) => new RentalImage(item)) ?? [];
		this.documentsMetadata = data.documentsMetadata?.map((item) => new RentalDocument(item)) ?? [];
		if (!this.name) this.name = this.rentalData.propertyName;
		if (!this.rate) this.rate = this.rentalData.monthlyRent;
	}

	getFullAddress(): string {
		return [this.address, this.city, this.state, this.postalCode].filter(Boolean).join(', ');
	}

	isAvailable(): boolean {
		return this.availability === 'available' && this.status === 'active';
	}
}
