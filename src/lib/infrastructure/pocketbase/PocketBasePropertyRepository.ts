import { Property } from '$lib/domain/Property';
import type { MaintenanceRecord } from '$lib/domain/MaintenanceRecord';
import type { Rental } from '$lib/domain/Rental';
import type { UtilityCollection } from '$lib/domain/UtilityCollection';
import {
	choosePrimaryLeaseRecord,
	sanitizeLeasePayload,
	type ChildCollection,
	type ImageUpload,
	type PropertyFiles,
	type RenterDocumentUpload
} from '$lib/repositories/PropertyRepository';
import { PropertyRepository } from '$lib/repositories/PropertyRepository';
import type { PocketBaseProvider } from './PocketBaseProvider';

type PropertyRecord = Record<string, unknown> & { id?: string; created?: string; updated?: string };

function parseJson<T>(value: unknown, fallback: T): T {
	if (typeof value !== 'string') return (value as T | undefined) ?? fallback;
	try {
		return JSON.parse(value) as T;
	} catch {
		return fallback;
	}
}

export class PocketBasePropertyRepository extends PropertyRepository {
	private readonly client;

	constructor(provider: PocketBaseProvider) {
		super();
		this.client = provider.getClient();
	}

	async get(): Promise<Property> {
		try {
			const result = await this.client.collection('property').getList<PropertyRecord>(1, 1);
			const record = result.items[0];
			if (!record) return new Property();
			const detailResult = await this.client.collection('rental_details').getList(1, 1, {
				filter: `property = "${record.id}"`,
				expand: 'lease,utilities.durring,payments,maintenance.vendor'
			});
			const detail = detailResult.items[0] as Record<string, unknown> | undefined;
			const expanded = (detail?.expand ?? {}) as Record<string, unknown>;
			const directPayments = await this.client
				.collection('payments')
				.getFullList()
				.catch(() => []);
			const propertyPayments = directPayments.filter((item) => {
				const relation = Array.isArray(item.property) ? item.property[0] : item.property;
				return relation === record.id;
			});
			const directLeases = await this.client
				.collection('leases')
				.getFullList()
				.catch(() => []);
			const propertyLeases = directLeases.filter((item) => item.property === record.id);
			const prioritizedLeases = [...propertyLeases].sort((first, second) => {
				const firstStatus = String((first as Record<string, unknown>).leaseStatus ?? '').toLowerCase();
				const secondStatus = String((second as Record<string, unknown>).leaseStatus ?? '').toLowerCase();
				if (firstStatus === 'upcoming' && secondStatus !== 'upcoming') return -1;
				if (secondStatus === 'upcoming' && firstStatus !== 'upcoming') return 1;
				return String((second as Record<string, unknown>).leaseStartDate ?? '').localeCompare(
					String((first as Record<string, unknown>).leaseStartDate ?? '')
				);
			});
			const directUtilities = await this.client
				.collection('utilities')
				.getFullList({ expand: 'durring' })
				.catch(() => []);
			const propertyUtilities = directUtilities.filter((item) => item.property === record.id);
			const expenseRecords = await this.client
				.collection('expenses')
				.getFullList()
				.catch(() => []);
			const directMaintenance = await this.client
				.collection('maintenance')
				.getFullList({ expand: 'vendor' })
				.catch(() => []);
			const propertyMaintenance = directMaintenance.filter((item) => {
				const relation = Array.isArray(item.property) ? item.property[0] : item.property;
				return relation === record.id;
			});
			const propertyExpenses = expenseRecords.filter((item) => {
				const relation = Array.isArray(item.property) ? item.property[0] : item.property;
				return relation === record.id;
			});
			const childRecords = async (collection: string, expand = '') =>
				(await this.client.collection(collection).getFullList(expand ? { expand } : {})).filter(
					(item) => {
						const relation = Array.isArray(item.property) ? item.property[0] : item.property;
						return relation === record.id;
					}
				);
			const propertyVendors = await childRecords('vendors');
			const propertyImages = await childRecords('images');
			const propertyDocuments = await childRecords('documents');
			const related = (name: string) => {
				const value = expanded[name];
				return Array.isArray(value) ? value : value ? [value] : [];
			};
			const resolveRelated = async (name: string, ids: unknown) => {
				const expandedRecords = related(name);
				if (expandedRecords.length) return expandedRecords;
				const relationIds = Array.isArray(ids) ? ids : ids ? [ids] : [];
				const collection = name === 'lease' ? 'leases' : name;
				return Promise.all(relationIds.map((id) => this.client.collection(collection).getOne(id)));
			};
			const leases = prioritizedLeases.length
				? prioritizedLeases
				: await resolveRelated('lease', detail?.lease);
			const utilities = propertyUtilities.length
				? propertyUtilities
				: await resolveRelated('utilities', detail?.utilities);
			const relationPayments = propertyPayments.length
				? propertyPayments
				: await resolveRelated('payments', detail?.payments);
			const maintenance = propertyMaintenance.length
				? propertyMaintenance
				: await resolveRelated('maintenance', detail?.maintenance);
			const maintenanceWithVendors = maintenance.map((item) => {
				const record = item as Record<string, unknown> & { expand?: Record<string, unknown> };
				const vendor = record.expand?.vendor as Record<string, unknown> | undefined;
				return { ...record, vendorName: typeof vendor?.name === 'string' ? vendor.name : '' };
			});
			const primaryLease = leases[0] ?? {};
			return new Property({
				...record,
				payments: relationPayments,
				expenses: propertyExpenses,
				maintenance: maintenanceWithVendors,
				vendors: propertyVendors,
				imagesMetadata: propertyImages,
				documentsMetadata: propertyDocuments,
				rentalData: {
					...detail,
					...primaryLease,
					utilityCollections: utilities.map((item) => {
						const utility = item as Record<string, unknown> & { expand?: Record<string, unknown> };
						const durring = Array.isArray(utility.expand?.durring) ? utility.expand.durring : [];
						const notes = durring
							.map((payment) => (payment as Record<string, unknown>).notes)
							.filter(Boolean);
						return { ...utility, durringTitle: notes.join(', ') } as Partial<UtilityCollection>;
					})
				} as unknown as Partial<Rental>
			});
		} catch {
			return new Property();
		}
	}

	async save(property: Property, files: PropertyFiles = {}): Promise<Property> {
		const form = new FormData();
		form.append('name', property.name);
		form.append('address', property.address);
		form.append('city', property.city);
		form.append('state', property.state);
		form.append('postalCode', property.postalCode);
		form.append('bedrooms', String(property.bedrooms));
		form.append('bathrooms', String(property.bathrooms));
		form.append('washer_dryer', String(property.washerDryer));
		files.documents?.forEach((file) => form.append('documents', file));
		const record = property.id
			? await this.client.collection('property').update<PropertyRecord>(property.id, form)
			: await this.client.collection('property').create<PropertyRecord>(form);
		if (!record.id) throw new Error('PocketBase returned a property without an id.');
		await this.replaceChildren(record.id, property, files);
		return this.map(record);
	}

	async uploadImage(propertyId: string, file: File, metadata: ImageUpload): Promise<void> {
		const form = new FormData();
		form.append('property', propertyId);
		form.append('title', metadata.title || file.name);
		form.append('description', metadata.description);
		form.append('imageType', metadata.imageType);
		form.append('fileName', file.name);
		form.append('file', file);
		const image = await this.client.collection('images').create(form);
		const propertyRecord = await this.client
			.collection('property')
			.getOne<PropertyRecord>(propertyId);
		const currentImages = Array.isArray(propertyRecord.images) ? propertyRecord.images : [];
		await this.client
			.collection('property')
			.update(propertyId, { images: [...currentImages, image.id] });
	}

	async updateImage(id: string, metadata: ImageUpload): Promise<void> {
		await this.client.collection('images').update(id, metadata);
	}

	async deleteChild(collection: ChildCollection, id: string): Promise<void> {
		await this.client.collection(collection).delete(id);
	}

	async uploadRenterDocument(
		propertyId: string,
		userId: string,
		file: File,
		metadata: RenterDocumentUpload
	): Promise<string> {
		const form = new FormData();
		form.append('property', propertyId);
		form.append('uploadedBy', userId);
		form.append('title', metadata.title);
		form.append('documentType', 'credit_report');
		form.append('documentDate', metadata.documentDate);
		form.append('notes', metadata.notes);
		form.append('fileName', file.name);
		form.append('file', file);
		const document = await this.client.collection('documents').create(form);
		return document.id as string;
	}

	async uploadLeaseDocument(propertyId: string, userId: string, file: File): Promise<void> {
		const form = new FormData();
		form.append('property', propertyId);
		form.append('uploadedBy', userId);
		form.append('title', 'Lease agreement');
		form.append('documentType', 'lease');
		form.append('fileName', file.name);
		form.append('file', file);
		await this.client.collection('documents').create(form);
	}

	async createLease(propertyId: string, leaseData: Record<string, unknown>): Promise<void> {
		const payload = sanitizeLeasePayload({ property: propertyId, ...leaseData });
		try {
			await this.client.collection('leases').create(payload);
		} catch (error) {
			const withoutImportantDocs = Object.fromEntries(
				Object.entries(payload).filter(([key]) => key !== 'important_docs')
			);
			if ('important_docs' in payload && withoutImportantDocs) {
				await this.client.collection('leases').create(withoutImportantDocs);
				return;
			}
			throw error;
		}
	}

	async uploadSignedAgreement(documentId: string, agreement: File): Promise<void> {
		const form = new FormData();
		form.append('agreement', agreement);
		await this.client.collection('documents').update(documentId, form);
	}

	async uploadDamageReport(
		propertyId: string,
		userId: string,
		file: File,
		notes: string,
		metadata?: { title?: string; documentType?: string }
	): Promise<void> {
		const documentType = metadata?.documentType ?? 'damage_report';
		const title = metadata?.title ?? 'Damage report';
		const form = new FormData();
		form.append('property', propertyId);
		form.append('uploadedBy', userId);
		form.append('title', title);
		form.append('documentType', documentType);
		form.append('notes', notes);
		form.append('fileName', file.name);
		form.append('file', file);

		try {
			await this.client.collection('documents').create(form);
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error ?? 'Unknown upload error');
			throw new Error(`Damage report upload failed: ${message}`);
		}

		try {
			const leaseRecords = await this.client.collection('leases').getFullList();
			const propertyLeaseRecords = leaseRecords.filter((item) => {
				const relation = Array.isArray(item.property) ? item.property[0] : item.property;
				return relation === propertyId;
			});
			const lease = choosePrimaryLeaseRecord(
				propertyLeaseRecords as Array<{ id?: string; leaseStatus?: string; leaseStartDate?: string; important_docs?: unknown }>
			);
			if (!lease?.id) return;

			const currentDocs = Array.isArray(lease.important_docs) ? lease.important_docs : [];
			const importantDocs = Array.from(new Set([...currentDocs, 'damage_report', documentType]));
			await this.client.collection('leases').update(lease.id, {
				leaseStatus: 'active',
				important_docs: importantDocs
			});
		} catch (error) {
			console.warn('Damage report saved, but the lease record update failed:', error);
		}
	}

	async saveMaintenance(
		propertyId: string,
		maintenance: MaintenanceRecord
	): Promise<MaintenanceRecord> {
		const data = { ...maintenance } as Record<string, unknown>;
		for (const key of ['id', 'created', 'updated', 'rentalId', 'vendorId', 'vendorName'])
			delete data[key];
		data.property = propertyId;
		const record = maintenance.id
			? await this.client.collection('maintenance').update(maintenance.id, data)
			: await this.client.collection('maintenance').create(data);
		return record as unknown as MaintenanceRecord;
	}

	private async replaceChildren(
		propertyId: string,
		property: Property,
		files: PropertyFiles
	): Promise<void> {
		const collections = [
			'rental_details',
			'leases',
			'payments',
			'expenses',
			'maintenance',
			'vendors',
			'utilities',
			'images',
			'documents'
		];
		for (const collection of collections) {
			const records = await this.client.collection(collection).getFullList();
			for (const record of records) {
				const relation = Array.isArray(record.property) ? record.property[0] : record.property;
				if (relation === propertyId) await this.client.collection(collection).delete(record.id);
			}
		}
		const strip = (value: object) => {
			const data = { ...(value as Record<string, unknown>) };
			for (const key of [
				'id',
				'created',
				'updated',
				'rentalId',
				'vendorId',
				'maintenanceId',
				'expenseId'
			])
				delete data[key];
			return data;
		};
		const rentalDetails = strip(property.rentalData);
		for (const key of [
			'leaseStartDate',
			'leaseEndDate',
			'monthlyRent',
			'securityDeposit',
			'rentDueDay',
			'leaseStatus'
		])
			delete rentalDetails[key];
		delete rentalDetails.utilityCollections;
		await this.client
			.collection('rental_details')
			.create({ property: propertyId, ...rentalDetails });
		await this.client.collection('leases').create({
			property: propertyId,
			leaseStartDate: property.rentalData.leaseStartDate,
			leaseEndDate: property.rentalData.leaseEndDate,
			monthlyRent: property.rentalData.monthlyRent,
			securityDeposit: property.rentalData.securityDeposit,
			rentDueDay: property.rentalData.rentDueDay,
			leaseStatus: property.rentalData.leaseStatus,
			rentDue: property.rentalData.rentDue || property.rentalData.leaseStartDate
		});
		for (const [collection, values] of [
			['payments', property.payments],
			['expenses', property.expenses],
			['maintenance', property.maintenance],
			['vendors', property.vendors],
			['images', property.imagesMetadata],
			['documents', property.documentsMetadata]
		] as const) {
			for (const value of values)
				await this.client.collection(collection).create({ property: propertyId, ...strip(value) });
		}
		for (const utility of property.rentalData.utilityCollections)
			await this.client.collection('utilities').create({ property: propertyId, ...strip(utility) });
		for (const [index, file] of (files.images ?? []).entries()) {
			const metadata = property.imagesMetadata[index] ?? {};
			const form = new FormData();
			form.append('property', propertyId);
			form.append('title', metadata.title ?? file.name);
			form.append('description', metadata.description ?? '');
			form.append('imageType', metadata.imageType ?? 'property');
			form.append('fileName', file.name);
			form.append('file', file);
			await this.client.collection('images').create(form);
		}
		const imageRecords = await this.client.collection('images').getFullList();
		const imageIds = imageRecords
			.filter((record) => {
				const relation = Array.isArray(record.property) ? record.property[0] : record.property;
				return relation === propertyId;
			})
			.map((record) => record.id);
		if (imageIds.length > 0)
			await this.client.collection('property').update(propertyId, { images: imageIds });
	}

	private map(record: PropertyRecord): Property {
		return new Property({
			...record,
			washerDryer: Boolean(record.washer_dryer),
			rentalData: parseJson<Partial<Rental>>(record.rentalData, {}),
			payments: parseJson(record.payments, []),
			expenses: parseJson(record.expenses, []),
			maintenance: parseJson(record.maintenance, []),
			vendors: parseJson(record.vendors, []),
			imagesMetadata: parseJson(record.imagesMetadata, []),
			documentsMetadata: parseJson(record.documentsMetadata, [])
		});
	}
}
