import type { Property } from '$lib/domain/Property';
import type { MaintenanceRecord } from '$lib/domain/MaintenanceRecord';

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

export abstract class PropertyRepository {
	abstract get(): Promise<Property>;
	abstract save(property: Property, files?: PropertyFiles): Promise<Property>;
	abstract uploadImage(propertyId: string, file: File, metadata: ImageUpload): Promise<void>;
	abstract updateImage(id: string, metadata: ImageUpload): Promise<void>;
	abstract saveMaintenance(
		propertyId: string,
		maintenance: MaintenanceRecord
	): Promise<MaintenanceRecord>;
	abstract deleteChild(collection: ChildCollection, id: string): Promise<void>;
	abstract uploadRenterDocument(
		propertyId: string,
		userId: string,
		file: File,
		metadata: RenterDocumentUpload
	): Promise<void>;
	abstract uploadLeaseDocument(propertyId: string, userId: string, file: File): Promise<void>;
	abstract uploadSignedAgreement(documentId: string, agreement: File): Promise<void>;
}
