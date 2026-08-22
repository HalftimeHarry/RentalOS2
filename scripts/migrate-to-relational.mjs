import PocketBase from 'pocketbase';
import { readFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'csv-parse/sync';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
process.loadEnvFile?.(resolve(root, '.env'));
const pocketBaseUrl = (
	process.env.POCKETBASE_URL ??
	process.env.PUBLIC_POCKETBASE_URL ??
	''
).replace(/\/$/, '');
if (!pocketBaseUrl) throw new Error('Set POCKETBASE_URL or PUBLIC_POCKETBASE_URL in .env.');
if (!process.env.POCKETBASE_LOGIN || !process.env.POCKETBASE_PASS) {
	throw new Error('Set POCKETBASE_LOGIN and POCKETBASE_PASS in .env to run the migration.');
}

const pb = new PocketBase(pocketBaseUrl);
const servicePath = resolve(root, 'temp/2728 B Street #102_Service.xlsx - Service.csv');
const tenantPath = resolve(root, 'temp/2728 B Street #102_Tenant_Info.xlsx - Tenant_Info.csv');
const readCsv = async (path) =>
	parse(await readFile(path, 'utf8'), {
		columns: true,
		skip_empty_lines: true,
		bom: true,
		relax_column_count: true
	});
const clean = (value) => value?.trim() ?? '';
const money = (value) => Number.parseFloat(clean(value).replace(/[$,]/g, '')) || 0;
const isoDate = (value) => {
	if (!value) return '';
	const [month, day, year] = value.split('/');
	return year ? `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}` : value;
};
const splitName = (value) => {
	const parts = clean(value).split(/\s+/);
	return { firstName: parts.shift() ?? '', lastName: parts.join(' ') };
};
const sourceData = async () => {
	const [serviceRows, tenantRows] = await Promise.all([readCsv(servicePath), readCsv(tenantPath)]);
	const tenantRow = tenantRows.at(-1);
	const tenant = splitName(tenantRow.Name);
	const rental = {
		propertyName: '2728 B Street #102',
		address: '2728 B Street #102',
		city: 'San Diego',
		state: 'CA',
		postalCode: '92102',
		status: 'active',
		availability: 'available',
		tenantFirstName: tenant.firstName,
		tenantLastName: tenant.lastName,
		tenantEmail: clean(tenantRow.Email),
		tenantPhone: clean(tenantRow.Phone),
		leaseStartDate: isoDate(tenantRow['Move-in']),
		leaseEndDate: isoDate(tenantRow['Move-out']),
		monthlyRent: money(tenantRow.Rent),
		securityDeposit: money(tenantRow['Deposit Amount']),
		rentDueDay: 1,
		leaseStatus: 'expired',
		notes: clean(tenantRow.Issue)
	};
	const vendors = serviceRows.map((row) => ({
		name: clean(row.Name),
		phone: clean(row.Phone),
		vendorTypes: [
			clean(row.Category).toLowerCase().includes('handyman')
				? 'handyman'
				: clean(row.Category).toLowerCase().includes('clean')
					? 'cleaning'
					: clean(row.Category).toLowerCase().includes('landlord') ||
						  clean(row.Category).toLowerCase().includes('lanlord')
						? 'general_contractor'
						: 'other'
		],
		notes: clean(row['More info'])
	}));
	const maintenance = serviceRows
		.filter((row) => clean(row.Issue))
		.map((row) => ({
			title: clean(row.Issue).split(',')[0],
			description: clean(row.Issue),
			reportedDate: '',
			status: 'reported',
			notes: `Imported from ${row.Name}`
		}));
	const utilities = [
		{
			provider: 'SDG&E',
			service: 'SDG&E',
			amount: 51.75,
			billingDate: '',
			status: 'collected',
			notes: ''
		},
		{
			provider: 'AT&T',
			service: 'AT&T Internet',
			amount: 47.51,
			billingDate: '',
			status: 'collected',
			notes: ''
		}
	];
	const expenses = [
		{
			category: 'maintenance',
			description: 'HVAC filter replacement',
			amount: 86,
			expenseDate: '2026-08-12',
			notes: 'Imported property expense'
		},
		{
			category: 'repair',
			description: 'Plumbing visit',
			amount: 300,
			expenseDate: '2026-08-06',
			notes: 'Imported property expense'
		}
	];
	const documents = tenantRows.flatMap((row) =>
		[...clean(row.PDF).matchAll(/'name': '([^']+)'[\s\S]*?'url': '([^']+)'/g)].map((match) => ({
			title: match[1],
			fileName: match[1],
			documentType: 'lease',
			documentDate: '',
			sourceUrl: match[2],
			notes: 'Imported metadata; upload the local file to PocketBase when available.'
		}))
	);
	const images = serviceRows
		.filter((row) => clean(row['More info']).includes('http'))
		.map((row) => ({
			title: `${clean(row.Name)} reference image`,
			description: clean(row.Issue),
			imageType: 'maintenance',
			fileName: basename(clean(row['More info']).split('?')[0]),
			takenDate: '',
			notes: `Source URL: ${clean(row['More info'])}`
		}));
	return {
		rental,
		payments: [],
		expenses,
		maintenance,
		vendors,
		utilities,
		images,
		documents
	};
};
const text = (name, required = false) => ({
	name,
	type: 'text',
	required,
	min: 0,
	max: 20000,
	pattern: ''
});
const number = (name) => ({
	name,
	type: 'number',
	min: null,
	max: null,
	noDecimal: false
});
const date = (name) => ({ name, type: 'date', min: '', max: '' });
const select = (name, values) => ({ name, type: 'select', maxSelect: 1, values });
const json = (name) => ({ name, type: 'json', maxSize: 2000000 });
const relation = (name, collectionId, required = true, maxSelect = 1) => ({
	name,
	type: 'relation',
	required,
	collectionId,
	cascadeDelete: true,
	minSelect: required ? 1 : 0,
	maxSelect
});
const file = (name) => ({
	name,
	type: 'file',
	maxSelect: 99,
	maxSize: 52428800,
	mimeTypes: [],
	thumbs: [],
	protected: false
});

const schemas = {
	property: [
		text('name', true),
		text('address'),
		text('city'),
		text('state'),
		text('postalCode'),
		number('bedrooms'),
		number('bathrooms'),
		{ name: 'washer_dryer', type: 'bool' },
		relation('images', '', false),
		file('documents')
	],
	rental_details: [
		text('property', true),
		select('status', ['active', 'inactive', 'maintenance']),
		select('availability', ['available', 'occupied', 'unavailable']),
		text('tenantFirstName'),
		text('tenantLastName'),
		text('tenantEmail'),
		text('tenantPhone'),
		text('emergencyContactName'),
		text('emergencyContactPhone'),
		text('notes'),
		relation('lease', '', false, 10),
		relation('utilities', '', false, 10),
		relation('payments', '', false, 10),
		relation('maintenance', '', false, 10)
	],
	leases: [
		text('property', true),
		date('leaseStartDate'),
		date('leaseEndDate'),
		number('monthlyRent'),
		number('securityDeposit'),
		number('rentDueDay'),
		select('leaseStatus', ['active', 'upcoming', 'expired', 'month_to_month']),
		date('rentDue', true),
		json('important_docs')
	],
	payments: [
		text('property', true),
		number('amountDue'),
		number('amountPaid'),
		date('dueDate'),
		date('paidDate'),
		select('paymentMethod', ['cash', 'check', 'bank_transfer', 'card', 'other']),
		select('type', ['rent', 'SDG&E', 'AT&T']),
		text('notes')
	],
	expenses: [
		text('property', true),
		text('vendor'),
		select('category', [
			'repair',
			'maintenance',
			'cleaning',
			'delivery',
			'utilities',
			'insurance',
			'tax',
			'hoa',
			'appliance',
			'supplies',
			'landscaping',
			'pest_control',
			'other'
		]),
		text('description'),
		number('amount'),
		date('expenseDate'),
		text('notes')
	],
	maintenance: [
		text('property', true),
		text('vendor'),
		text('title'),
		text('description'),
		date('reportedDate'),
		date('scheduledDate'),
		date('completedDate'),
		select('status', ['reported', 'scheduled', 'in_progress', 'completed', 'cancelled']),
		number('estimatedCost'),
		number('actualCost'),
		text('notes')
	],
	vendors: [
		text('property', true),
		text('name'),
		text('contactName'),
		json('vendorTypes'),
		text('phone'),
		text('email'),
		text('website'),
		text('address'),
		text('city'),
		text('state'),
		text('postalCode'),
		text('notes'),
		{ name: 'isActive', type: 'bool' }
	],
	utilities: [
		text('property', true),
		text('provider'),
		select('service', ['SDG&E', 'AT&T Internet']),
		number('amount'),
		date('billingDate'),
		select('status', ['collected', 'pending']),
		text('notes'),
		relation('durring', '', false, 10)
	],
	images: [
		text('property', true),
		text('maintenance'),
		text('expense'),
		text('title'),
		text('description'),
		text('imageType'),
		text('fileName'),
		date('takenDate'),
		file('file')
	],
	documents: [
		text('property', true),
		relation('uploadedBy', '_pb_users_auth_', false),
		text('maintenance'),
		text('expense'),
		text('title'),
		text('documentType'),
		text('fileName'),
		date('documentDate'),
		text('notes'),
		file('file')
	]
};

const collectionId = {};
async function ensureCollection(name) {
	try {
		const existing = await pb.collections.getOne(name);
		collectionId[name] = existing.id;
		return existing;
	} catch (error) {
		if (error?.status !== 404) throw error;
		const created = await pb.collections.create({
			name,
			type: 'base',
			listRule: '',
			viewRule: '',
			createRule: '',
			updateRule: '',
			deleteRule: '',
			fields: []
		});
		collectionId[name] = created.id;
		return created;
	}
}
function configuredFields(name) {
	return schemas[name].map((field) => {
		const target =
			field.name === 'property'
				? 'property'
				: field.name === 'uploadedBy'
					? '_pb_users_auth_'
					: field.name === 'images'
						? 'images'
						: field.name === 'lease'
							? 'leases'
							: field.name === 'utilities'
								? 'utilities'
								: field.name === 'payments'
									? 'payments'
									: field.name === 'maintenance'
										? 'maintenance'
										: field.name === 'durring'
											? 'payments'
											: field.name === 'vendor'
												? 'vendors'
												: field.name === 'maintenance'
													? 'maintenance'
													: field.name === 'expense'
														? 'expenses'
														: null;
		const multi = ['images', 'lease', 'utilities', 'payments', 'maintenance', 'durring'].includes(
			field.name
		);
		return target
			? relation(
					field.name,
					target === '_pb_users_auth_' ? '_pb_users_auth_' : collectionId[target],
					field.name === 'property',
					multi ? 10 : 1
				)
			: field;
	});
}
async function ensureConfiguredCollection(name) {
	let current;
	try {
		current = await pb.collections.getOne(name);
	} catch (error) {
		if (error?.status !== 404) throw error;
		const created = await pb.collections.create({
			name,
			type: 'base',
			listRule: '',
			viewRule: '',
			createRule: '',
			updateRule: '',
			deleteRule: '',
			fields: configuredFields(name)
		});
		collectionId[name] = created.id;
		return created;
	}
	collectionId[name] = current.id;
	const fields = configuredFields(name).map((field) => {
		const existing = current.fields.find((item) => item.name === field.name);
		return existing?.id ? { ...field, id: existing.id } : field;
	});
	return pb.collections.update(current.id, { fields });
}
async function ensureUserSigningFields() {
	const users = await pb.collections.getOne('_pb_users_auth_');
	const fields = [...users.fields];
	for (const name of ['signature', 'initials']) {
		if (!fields.some((field) => field.name === name)) {
			fields.push({
				name,
				type: 'file',
				maxSelect: 1,
				maxSize: 10485760,
				mimeTypes: ['image/png', 'image/jpeg'],
				thumbs: [],
				protected: true
			});
		}
	}
	await pb.collections.update(users.id, { ...users, fields });
}
const parseJson = (value, fallback) => {
	if (Array.isArray(value)) return value;
	if (value && typeof value === 'object') return value;
	if (typeof value !== 'string') return fallback;
	try {
		return JSON.parse(value);
	} catch {
		return fallback;
	}
};

try {
	await pb
		.collection('_superusers')
		.authWithPassword(process.env.POCKETBASE_LOGIN, process.env.POCKETBASE_PASS);
	await ensureUserSigningFields();
	const propertyPage = await pb.collection('property').getList(1, 1);
	let property = propertyPage.items[0];
	const imported = await sourceData();
	if (!property) {
		property = await pb.collection('property').create({
			name: imported.rental.propertyName,
			address: imported.rental.address,
			city: imported.rental.city,
			state: imported.rental.state,
			postalCode: imported.rental.postalCode
		});
	}
	const existingRentalDetail = (await pb.collection('rental_details').getFullList()).find(
		(record) =>
			(Array.isArray(record.property) ? record.property[0] : record.property) === property.id
	);
	const embedded = property.rentalData
		? {
				rental: parseJson(property.rentalData, {}),
				payments: parseJson(property.payments, []),
				expenses: parseJson(property.expenses, []),
				maintenance: parseJson(property.maintenance, []),
				vendors: parseJson(property.vendors, []),
				utilities: parseJson(parseJson(property.rentalData, {}).utilityCollections, []),
				images: parseJson(property.imagesMetadata, []),
				documents: parseJson(property.documentsMetadata, [])
			}
		: imported;
	const rental = { ...(existingRentalDetail ?? {}), ...embedded.rental };
	const { payments, expenses, maintenance, vendors, utilities, images, documents } = embedded;

	await ensureCollection('property');
	const childCollections = [
		'vendors',
		'rental_details',
		'leases',
		'payments',
		'utilities',
		'expenses',
		'maintenance',
		'images',
		'documents'
	];
	for (const name of childCollections) await ensureCollection(name);
	for (const name of childCollections) await ensureConfiguredCollection(name);
	await ensureConfiguredCollection('property');
	const propertyRecords = async (name) =>
		(await pb.collection(name).getFullList()).filter(
			(record) =>
				(Array.isArray(record.property) ? record.property[0] : record.property) === property.id
		);
	const leaseRecords = await pb.collection('leases').getFullList();
	const existingLease = leaseRecords.find((record) => record.property === property.id);
	if (!existingLease)
		await pb.collection('leases').create({
			property: property.id,
			leaseStartDate: rental.leaseStartDate,
			leaseEndDate: rental.leaseEndDate,
			monthlyRent: rental.monthlyRent,
			securityDeposit: rental.securityDeposit,
			rentDueDay: rental.rentDueDay,
			leaseStatus: rental.leaseStatus,
			rentDue: rental.leaseStartDate
		});

	const vendorIds = new Map(
		(await propertyRecords('vendors')).map((vendor) => [vendor.name, vendor.id])
	);
	for (const vendor of vendors)
		if (!vendorIds.has(vendor.name)) {
			const created = await pb.collection('vendors').create({ property: property.id, ...vendor });
			vendorIds.set(vendor.name, created.id);
		}
	const paymentRecords = await propertyRecords('payments');
	for (const item of payments)
		if (
			!paymentRecords.some(
				(record) => record.dueDate === item.dueDate && record.type === (item.type ?? 'rent')
			)
		)
			paymentRecords.push(
				await pb
					.collection('payments')
					.create({ property: property.id, ...item, type: item.type ?? 'rent' })
			);
	for (const item of expenses)
		if (
			!(await propertyRecords('expenses')).some((record) => record.description === item.description)
		)
			await pb
				.collection('expenses')
				.create({ property: property.id, ...item, vendor: item.vendorId ?? '' });
	const maintenanceRecords = await propertyRecords('maintenance');
	for (const item of maintenance)
		if (!maintenanceRecords.some((record) => record.title === item.title))
			maintenanceRecords.push(
				await pb
					.collection('maintenance')
					.create({ property: property.id, ...item, vendor: item.vendorId ?? '' })
			);
	const utilityRecords = await propertyRecords('utilities');
	for (const item of utilities)
		if (!utilityRecords.some((record) => record.service === item.service))
			utilityRecords.push(
				await pb.collection('utilities').create({
					property: property.id,
					...item,
					durring: paymentRecords.map((record) => record.id)
				})
			);
	const imageRecords = await propertyRecords('images');
	for (const item of images)
		if (!imageRecords.some((record) => record.fileName === item.fileName))
			await pb.collection('images').create({
				property: property.id,
				...item,
				maintenance: item.maintenanceId ?? '',
				expense: item.expenseId ?? ''
			});
	const documentRecords = await propertyRecords('documents');
	for (const item of documents)
		if (!documentRecords.some((record) => record.fileName === item.fileName))
			await pb.collection('documents').create({
				property: property.id,
				...item,
				maintenance: item.maintenanceId ?? '',
				expense: item.expenseId ?? ''
			});
	const rentalDetails = { ...rental };
	await pb.collection('property').update(property.id, {
		name: rental.propertyName || property.name,
		address: rental.address || property.address,
		city: rental.city || property.city,
		state: rental.state || property.state,
		postalCode: rental.postalCode || property.postalCode,
		bedrooms: Number(rental.bedrooms ?? property.bedrooms ?? 0),
		bathrooms: Number(rental.bathrooms ?? property.bathrooms ?? 0)
	});
	for (const field of [
		'propertyName',
		'address',
		'city',
		'state',
		'postalCode',
		'bedrooms',
		'bathrooms',
		'leaseStartDate',
		'leaseEndDate',
		'monthlyRent',
		'securityDeposit',
		'rentDueDay',
		'leaseStatus'
	])
		delete rentalDetails[field];
	const existingRentalDetails = await pb.collection('rental_details').getFullList();
	if (!existingRentalDetails.some((record) => record.property === property.id))
		await pb.collection('rental_details').create({ property: property.id, ...rentalDetails });

	const propertyCollection = await pb.collections.getOne('property');
	const propertyFields = propertyCollection.fields.filter(
		(field) =>
			![
				'rentalData',
				'payments',
				'expenses',
				'maintenance',
				'vendors',
				'imagesMetadata',
				'documentsMetadata'
			].includes(field.name)
	);
	await pb.collections.update(propertyCollection.id, {
		...propertyCollection,
		fields: propertyFields
	});
	console.log(`Migrated property ${property.id} to relational collections at ${pocketBaseUrl}`);
	console.log(
		`Created rental details, ${payments.length} payments, ${expenses.length} expenses, ${maintenance.length} maintenance records, ${vendors.length} vendors, ${utilities.length} utilities, ${images.length} images, and ${documents.length} documents.`
	);
} catch (error) {
	throw new Error(`Relational migration failed at ${pocketBaseUrl}: ${error.message}`, {
		cause: error
	});
}
