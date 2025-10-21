import {
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
	NodeOperationError,
} from 'n8n-workflow';
import { AspeApiUtils } from '../../utils/aspeApi';

export class SendWaTemplates implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Send Wa Templates',
		name: 'sendWaTemplates',
		icon: 'file:aspe.svg',
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["botId"]}}',
		description: 'Send WhatsApp Templates through ASPE.ai',
		defaults: {
			name: 'Send Wa Templates',
		},
		inputs: ['main'],
		outputs: ['main'],
		credentials: [
			{
				name: 'AspeApi',
				required: true,
			},
		],
		requestDefaults: {
			baseURL: 'https://main-dev.aspe.ai',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
		},
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Send Template',
						value: 'sendTemplate',
						description: 'Send a WhatsApp template message',
						action: 'Send a template message',
					},
				],
				default: 'sendTemplate',
			},
			{
				displayName: 'Bot Name or ID',
				name: 'botId',
				type: 'options',
				typeOptions: {
					loadOptionsMethod: 'getBots',
				},
				default: '',
				required: true,
				description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
			},
			{
				displayName: 'Template Name or ID',
				name: 'templateId',
				type: 'options',
				typeOptions: {
					loadOptionsMethod: 'getTemplates',
					loadOptionsDependsOn: ['botId'],
				},
				default: '',
				required: true,
				description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
			},
			{
				displayName: 'Recipient Phone Number',
				name: 'phoneNumber',
				type: 'string',
				default: '',
				required: true,
				description: 'Phone number of the recipient (include country code, e.g., +1234567890)',
			},
			{
				displayName: 'Template Parameters (JSON)',
				name: 'templateParameters',
				type: 'json',
				default: '{}',
				description: 'Template parameters as JSON object. Use "Get Template Info" to see required parameters.',
			},
			{
				displayName: 'Get Template Info',
				name: 'getTemplateInfo',
				type: 'boolean',
				default: false,
				description: 'Whether to fetch and return template components and field information instead of sending the message',
			},
		],
	};

	methods = {
		loadOptions: {
			async getBots(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const bots = await AspeApiUtils.getBots.call(this);
				return AspeApiUtils.botsToOptions(bots);
			},

			async getTemplates(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const botId = this.getCurrentNodeParameter('botId') as string;
				const templates = await AspeApiUtils.getTemplates.call(this, botId);
				return AspeApiUtils.templatesToOptions(templates);
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const operation = this.getNodeParameter('operation', i) as string;
				const botId = this.getNodeParameter('botId', i) as string;
				const templateId = this.getNodeParameter('templateId', i) as string;
				const phoneNumber = this.getNodeParameter('phoneNumber', i) as string;
				const templateParametersJson = this.getNodeParameter('templateParameters', i) as string;
				const getTemplateInfo = this.getNodeParameter('getTemplateInfo', i) as boolean;

				if (operation === 'sendTemplate') {
					// Get template info to extract name and language
					const templates = await AspeApiUtils.getTemplates.call(this, botId);
					const templateInfo = AspeApiUtils.getTemplateInfo(templates, templateId);

					if (!templateInfo) {
						throw new NodeOperationError(this.getNode(), 'Template not found');
					}

					// Get template components
					const components = await AspeApiUtils.getTemplateComponents.call(
						this,
						botId,
						templateInfo.name,
						templateInfo.language
					);

					if (getTemplateInfo) {
						// Return template information instead of sending
						const templateFields = AspeApiUtils.generateTemplateFields(components);

						returnData.push({
							json: {
								templateInfo: {
									name: templateInfo.name,
									language: templateInfo.language,
								},
								components: components.components,
								fields: components.fields,
								dynamicFields: templateFields,
								hasVariables: AspeApiUtils.hasTemplateVariables(components),
								exampleParameters: SendWaTemplates.generateExampleParameters(components),
							},
							pairedItem: { item: i },
						});
					} else {
						// Parse template parameters
						let templateParameters: Record<string, string> = {};
						try {
							templateParameters = JSON.parse(templateParametersJson);
						} catch (error) {
							throw new NodeOperationError(this.getNode(), 'Invalid JSON in template parameters');
						}

						// Validate required parameters
						if (AspeApiUtils.hasTemplateVariables(components)) {
							const missingParams: string[] = [];
							components.fields.forEach((field) => {
								if (!templateParameters[field.index.toString()]) {
									missingParams.push(`{{${field.index}}} (${field.example})`);
								}
							});

							if (missingParams.length > 0) {
								throw new NodeOperationError(
									this.getNode(),
									`Missing required parameters: ${missingParams.join(', ')}`
								);
							}
						}

						// Build the correct payload format
						const templateName = `${templateInfo.name}--${templateInfo.language}`;

						// Separate parameters by location (BODY, HEADER)
						const bodyParams: Record<string, string> = {};
						const headerParams: Record<string, string> = {};

						components.fields.forEach((field) => {
							const paramValue = templateParameters[field.index.toString()];
							if (paramValue) {
								if (field.location === 'body') {
									bodyParams[field.index.toString()] = paramValue;
								} else if (field.location === 'header') {
									headerParams[field.index.toString()] = paramValue;
								}
							}
						});

						const requestBody: any = {
							template: templateName,
							send_to: phoneNumber,
						};

						// Only add BODY and HEADER if they have parameters
						if (Object.keys(bodyParams).length > 0) {
							requestBody.BODY = bodyParams;
						}
						if (Object.keys(headerParams).length > 0) {
							requestBody.HEADER = headerParams;
						}

						const response = await this.helpers.requestWithAuthentication.call(
							this,
							'AspeApi',
							{
								url: `/wa/make/${botId}/templates/send`,
								method: 'POST',
								body: requestBody,
								headers: {
									"Authorization": 'Bearer {{$credentials.apiKey}}',
								},
							},
						);

						returnData.push({
							json: {
								...response,
								templateInfo: {
									name: templateInfo.name,
									language: templateInfo.language,
								},
							},
							pairedItem: { item: i },
						});
					}
				}
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: { error: error.message },
						pairedItem: { item: i },
					});
				} else {
					throw error;
				}
			}
		}

		return [returnData];
	}

	private static generateExampleParameters(components: any): Record<string, string> {
		const exampleParams: Record<string, string> = {};

		components.fields.forEach((field: any) => {
			exampleParams[field.index.toString()] = field.example;
		});

		return exampleParams;
	}
}
