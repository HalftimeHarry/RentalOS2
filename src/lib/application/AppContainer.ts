import { PocketBaseProvider } from '$lib/infrastructure/pocketbase/PocketBaseProvider';
import { PocketBasePropertyRepository } from '$lib/infrastructure/pocketbase/PocketBasePropertyRepository';
import { PropertyService } from '$lib/services/PropertyService';

export class AppContainer {
	readonly propertyService: PropertyService;

	constructor(provider = new PocketBaseProvider()) {
		this.propertyService = new PropertyService(new PocketBasePropertyRepository(provider));
	}
}
