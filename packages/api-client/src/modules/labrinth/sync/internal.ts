import { AbstractModule } from '../../../core/abstract-module'
import type { Labrinth } from '../types'

export class LabrinthSyncInternalModule extends AbstractModule {
	public getModuleID(): string {
		return 'labrinth_sync_internal'
	}

	public async startCurseForgeSync(
		request: Labrinth.Sync.Internal.StartCurseForgeSyncRequest,
	): Promise<Labrinth.Sync.Internal.StartSyncResponse> {
		return this.client.request<Labrinth.Sync.Internal.StartSyncResponse>('/admin/sync/curseforge', {
			api: 'labrinth',
			version: 'internal',
			method: 'POST',
			body: request,
		})
	}
}
