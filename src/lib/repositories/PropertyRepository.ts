import type { Property } from '$lib/domain/Property';
import type { MaintenanceRecord } from '$lib/domain/MaintenanceRecord';

export type PropertyFiles = { images?: File[]; documents?: File[] };
export type ImageUpload = {
	title: string;
	description: string;
	imageType: string;
};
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
	abstract saveMaintenance(
		propertyId: string,
		maintenance: MaintenanceRecord
	): Promise<MaintenanceRecord>;
	abstract deleteChild(collection: ChildCollection, id: string): Promise<void>;
}
