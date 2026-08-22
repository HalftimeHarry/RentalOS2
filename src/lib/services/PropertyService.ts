import type { Property } from '$lib/domain/Property';
import type { MaintenanceRecord } from '$lib/domain/MaintenanceRecord';
import type {
	ChildCollection,
	ImageUpload,
	PropertyFiles,
	PropertyRepository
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

	saveMaintenance(propertyId: string, maintenance: MaintenanceRecord): Promise<MaintenanceRecord> {
		return this.repository.saveMaintenance(propertyId, maintenance);
	}

	deleteChild(collection: ChildCollection, id: string): Promise<void> {
		return this.repository.deleteChild(collection, id);
	}
}
