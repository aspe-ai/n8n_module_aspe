import {
	IExecuteFunctions,
	ILoadOptionsFunctions,
	NodeOperationError,
} from 'n8n-workflow';

export interface Bot {
	id: string;
	name: string;
	[key: string]: any;
}

export interface Template {
	id: string;
	name: string;
	status: string;
	category: string;
	language: string;
	[key: string]: any;
}

export interface TemplateComponent {
	type: string;
	text: string;
	example?: {
		body_text?: string[][];
		header_text?: string[][];
	};
	[key: string]: any;
}

export interface TemplateField {
	location: string;
	index: number;
	type: string;
	example: string;
}

export interface TemplateComponentsResponse {
	components: TemplateComponent[];
	fields: TemplateField[];
}

/**
 * Shared utility functions for ASPE.ai API operations
 */
export class AspeApiUtils {
	/**
	 * Fetches all bots for the authenticated user
	 */
	static async getBots(this: ILoadOptionsFunctions): Promise<Bot[]> {
		try {
			const response = await this.helpers.requestWithAuthentication.call(
				this,
				'AspeApi',
				{
					url: '/get_bots_by_key',
					method: 'GET',
					headers: {
						"aspe_api_token": '{{$credentials.apiKey}}',
					},
				},
			);

			if (!Array.isArray(response)) {
				throw new NodeOperationError(this.getNode(), 'Response is not an array');
			}

			return response;
		} catch (error) {
			throw new NodeOperationError(this.getNode(), `Failed to load bots: ${error.message}`);
		}
	}

	/**
	 * Fetches templates for a specific bot
	 */
	static async getTemplates(this: IExecuteFunctions | ILoadOptionsFunctions, botId: string): Promise<Template[]> {
		if (!botId) {
			return [];
		}

		try {
			const response = await this.helpers.requestWithAuthentication.call(
				this,
				'AspeApi',
				{
					url: `/wa/make/${botId}/templates?fetch_all=true`,
					method: 'GET',
					headers: {
						"Authorization": 'Bearer {{$credentials.apiKey}}',
					},
				},
			);

			// Handle the API response structure
			if (response && response.templates && Array.isArray(response.templates)) {
				return response.templates;
			}

			if (Array.isArray(response)) {
				return response;
			}

			throw new NodeOperationError(this.getNode(), 'Response is not in expected format');
		} catch (error) {
			throw new NodeOperationError(this.getNode(), `Failed to load templates: ${error.message}`);
		}
	}

	/**
	 * Gets detailed information about a specific bot
	 */
	static async getBotInfo(this: ILoadOptionsFunctions, botId: string): Promise<Bot> {
		if (!botId) {
			throw new NodeOperationError(this.getNode(), 'Bot ID is required');
		}

		try {
			const response = await this.helpers.requestWithAuthentication.call(
				this,
				'AspeApi',
				{
					url: `/get_bot_by_key`,
					method: 'GET',
					headers: {
						"aspe_api_token": '{{$credentials.apiKey}}',
					},
				},
			);

			return response;
		} catch (error) {
			throw new NodeOperationError(this.getNode(), `Failed to get bot info: ${error.message}`);
		}
	}

	/**
	 * Fetches template components for a specific template
	 */
	static async getTemplateComponents(this: IExecuteFunctions | ILoadOptionsFunctions, botId: string, templateName: string, language: string): Promise<TemplateComponentsResponse> {
		if (!botId || !templateName || !language) {
			throw new NodeOperationError(this.getNode(), 'Bot ID, template name, and language are required');
		}

		try {
			const response = await this.helpers.requestWithAuthentication.call(
				this,
				'AspeApi',
				{
					url: `/wa/make/${botId}/templates?fetch_all=true`,
					method: 'GET',
					headers: {
						"Authorization": 'Bearer {{$credentials.apiKey}}',
					},
				},
			);

			// Find the specific template
			let templates = [];
			if (response && response.templates && Array.isArray(response.templates)) {
				templates = response.templates;
			} else if (Array.isArray(response)) {
				templates = response;
			}

			const template = templates.find((t: Template) => t.name === templateName && t.language === language);
			if (!template) {
				throw new NodeOperationError(this.getNode(), `Template ${templateName} with language ${language} not found`);
			}

			// Fetch template components using the template ID
			const componentsResponse = await this.helpers.requestWithAuthentication.call(
				this,
				'AspeApi',
				{
					url: `/wa/make/${botId}/templates/${template.id}/components`,
					method: 'GET',
					headers: {
						"Authorization": 'Bearer {{$credentials.apiKey}}',
					},
				},
			);

			if (componentsResponse && componentsResponse.components && componentsResponse.fields) {
				return componentsResponse;
			}

			throw new NodeOperationError(this.getNode(), 'Template components response is not in expected format');
		} catch (error) {
			throw new NodeOperationError(this.getNode(), `Failed to load template components: ${error.message}`);
		}
	}

	/**
	 * Converts bot array to n8n options format
	 */
	static botsToOptions(bots: Bot[]): Array<{ name: string; value: string }> {
		return bots.map((bot) => ({
			name: bot.name || bot.id,
			value: bot.id,
		}));
	}

	/**
	 * Converts template array to n8n options format
	 */
	static templatesToOptions(templates: Template[]): Array<{ name: string; value: string }> {
		return templates.map((template) => ({
			name: `${template.name} (${template.language}) - ${template.status}`,
			value: template.id,
		}));
	}

	/**
	 * Gets template name and language from template ID
	 */
	static getTemplateInfo(templates: Template[], templateId: string): { name: string; language: string } | null {
		const template = templates.find((t) => t.id === templateId);
		if (!template) {
			return null;
		}
		return {
			name: template.name,
			language: template.language,
		};
	}

	/**
	 * Generates dynamic form fields from template components
	 */
	static generateTemplateFields(componentsResponse: TemplateComponentsResponse): Array<{
		displayName: string;
		name: string;
		type: string;
		default: string;
		description: string;
		required: boolean;
	}> {
		const fields: Array<{
			displayName: string;
			name: string;
			type: string;
			default: string;
			description: string;
			required: boolean;
		}> = [];

		// Get the body component text for display
		const bodyComponent = componentsResponse.components.find(c => c.type === 'BODY');
		if (bodyComponent) {
			// Add a display field showing the template text
			fields.push({
				displayName: 'Template Preview',
				name: 'templatePreview',
				type: 'string',
				default: bodyComponent.text,
				description: 'Template text with placeholders',
				required: false,
			});
		}

		// Generate fields for each variable
		componentsResponse.fields.forEach((field) => {
			if (field.location === 'body' || field.location === 'header') {
				fields.push({
					displayName: `{{${field.index}}} - ${field.example}`,
					name: `param_${field.index}`,
					type: 'string',
					default: '',
					description: `Parameter for {{${field.index}}} (Example: ${field.example})`,
					required: true,
				});
			}
		});

		return fields;
	}

	/**
	 * Checks if template has variables
	 */
	static hasTemplateVariables(componentsResponse: TemplateComponentsResponse): boolean {
		return componentsResponse.fields.length > 0;
	}
}
