import { PocketBaseProvider } from '$lib/infrastructure/pocketbase/PocketBaseProvider';
import { PocketBasePropertyRepository } from '$lib/infrastructure/pocketbase/PocketBasePropertyRepository';
import { PropertyService } from '$lib/services/PropertyService';
import { AccountService } from '$lib/services/AccountService';

export class AppContainer {
	readonly propertyService: PropertyService;
	readonly accountService: AccountService;

	constructor(provider = new PocketBaseProvider()) {
		this.propertyService = new PropertyService(new PocketBasePropertyRepository(provider));
		this.accountService = new AccountService(provider);
	}
}
