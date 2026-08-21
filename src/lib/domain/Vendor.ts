export const vendorTypeOptions = [
	'cleaning',
	'handyman',
	'plumbing',
	'electrical',
	'hvac',
	'appliance_repair',
	'landscaping',
	'pest_control',
	'painting',
	'locksmith',
	'delivery',
	'moving',
	'junk_removal',
	'property_inspection',
	'general_contractor',
	'roofing',
	'flooring',
	'internet',
	'utilities',
	'insurance',
	'legal',
	'other'
] as const;
export type VendorType = (typeof vendorTypeOptions)[number];
export class Vendor {
	id = '';
	name = '';
	contactName = '';
	vendorTypes: VendorType[] = [];
	phone = '';
	email = '';
	website = '';
	address = '';
	city = '';
	state = '';
	postalCode = '';
	notes = '';
	isActive = true;
	created = '';
	updated = '';
	constructor(data: Partial<Vendor> = {}) {
		Object.assign(this, data);
	}
}
