import { AbstractModule } from '../../../core/abstract-module'
import type { Labrinth } from '../types'

export class LabrinthSyncV3Module extends AbstractModule {
	public getModuleID(): string {
		return 'labrinth_sync_v3'
	}

	public async getModrinthConnection(): Promise<Labrinth.Sync.v3.SyncConnection> {
		return this.client.request<Labrinth.Sync.v3.SyncConnection>('/sync/modrinth', {
			api: 'labrinth',
			version: 3,
			method: 'GET',
		})
	}

	public async connectModrinth(
		redirect = '/settings/connections',
	): Promise<Labrinth.Sync.v3.ModrinthConnectResponse> {
		return this.client.request<Labrinth.Sync.v3.ModrinthConnectResponse>('/sync/modrinth/connect', {
			api: 'labrinth',
			version: 3,
			method: 'GET',
			params: { redirect },
		})
	}

	public async disconnectModrinth(): Promise<void> {
		return this.client.request('/sync/modrinth', {
			api: 'labrinth',
			version: 3,
			method: 'DELETE',
		})
	}

	public async listModrinthProjects(): Promise<Labrinth.Sync.v3.RemoteProjectSummary[]> {
		return this.client.request<Labrinth.Sync.v3.RemoteProjectSummary[]>('/sync/modrinth/projects', {
			api: 'labrinth',
			version: 3,
			method: 'GET',
		})
	}

	public async startModrinthSync(
		request: Labrinth.Sync.v3.StartModrinthSyncRequest,
	): Promise<Labrinth.Sync.v3.StartSyncResponse> {
		return this.client.request<Labrinth.Sync.v3.StartSyncResponse>('/sync/modrinth', {
			api: 'labrinth',
			version: 3,
			method: 'POST',
			body: request,
		})
	}

	public async getJob(jobId: string): Promise<Labrinth.Sync.v3.SyncJob> {
		return this.client.request<Labrinth.Sync.v3.SyncJob>(`/sync/jobs/${jobId}`, {
			api: 'labrinth',
			version: 3,
			method: 'GET',
		})
	}
}
