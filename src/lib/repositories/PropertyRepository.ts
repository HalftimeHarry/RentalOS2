import type { Property } from '$lib/domain/Property';

export type PropertyFiles = { images?: File[]; documents?: File[] };
export type ImageUpload = {
	title: string;
	description: string;
	imageType: string;
};

export abstract class PropertyRepository {
	abstract get(): Promise<Property>;
	abstract save(property: Property, files?: PropertyFiles): Promise<Property>;
	abstract uploadImage(propertyId: string, file: File, metadata: ImageUpload): Promise<void>;
}
