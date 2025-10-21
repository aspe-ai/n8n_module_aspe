import {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class AspeApi implements ICredentialType {
	name = 'aspeApi';
	displayName = 'ASPE.ai API';
	documentationUrl = 'https://main-dev.aspe.ai/docs';
	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description: 'Your ASPE.ai API key for accessing all ASPE.ai services',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				aspe_api_token: '{{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://main-dev.aspe.ai',
			url: '/verify_api_key',
			method: 'GET',
		},
	};
}
