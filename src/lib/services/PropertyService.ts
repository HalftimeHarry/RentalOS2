import type { Property } from '$lib/domain/Property';
import type { MaintenanceRecord } from '$lib/domain/MaintenanceRecord';
import type { Rental } from '$lib/domain/Rental';
import type {
	ChildCollection,
	ImageUpload,
	PropertyFiles,
	PropertyRepository,
	RenterDocumentUpload
} from '$lib/repositories/PropertyRepository';

export class PropertyService {
	constructor(private readonly repository: PropertyRepository) {}

	getProperty(): Promise<Property> {
		return this.repository.get();
	}

	saveProperty(property: Property, files?: PropertyFiles): Promise<Property> {
		return this.repository.save(property, files);
	}

	uploadImage(propertyId: string, file: File, metadata: ImageUpload): Promise<void> {
		return this.repository.uploadImage(propertyId, file, metadata);
	}

	updateImage(id: string, metadata: ImageUpload): Promise<void> {
		return this.repository.updateImage(id, metadata);
	}

	saveMaintenance(propertyId: string, maintenance: MaintenanceRecord): Promise<MaintenanceRecord> {
		return this.repository.saveMaintenance(propertyId, maintenance);
	}

	createLease(propertyId: string, leaseData: Partial<Rental>): Promise<void> {
		return this.repository.createLease(propertyId, leaseData);
	}

	deleteChild(collection: ChildCollection, id: string): Promise<void> {
		return this.repository.deleteChild(collection, id);
	}

	uploadRenterDocument(
		propertyId: string,
		userId: string,
		file: File,
		metadata: RenterDocumentUpload
	): Promise<string> {
		return this.repository.uploadRenterDocument(propertyId, userId, file, metadata);
	}

	uploadLeaseDocument(propertyId: string, userId: string, file: File): Promise<void> {
		return this.repository.uploadLeaseDocument(propertyId, userId, file);
	}

	uploadSignedAgreement(documentId: string, agreement: File): Promise<void> {
		return this.repository.uploadSignedAgreement(documentId, agreement);
	}

	uploadDamageReport(
		propertyId: string,
		userId: string,
		file: File,
		notes: string,
		metadata?: { title?: string; documentType?: string }
	): Promise<void> {
		return this.repository.uploadDamageReport(propertyId, userId, file, notes, metadata);
	}
}
