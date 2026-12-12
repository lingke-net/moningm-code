import { AbstractModule } from '../../../../core/abstract-module'
import type { Labrinth } from '../../types'

export class LabrinthAdminProjectsInternalModule extends AbstractModule {
	public getModuleID(): string {
		return 'labrinth_admin_projects_internal'
	}

	public async list(
		params: {
			query?: string
			owner_id?: string
			provider?: string
			external_id?: string
			limit?: number
			offset?: number
		} = {},
	): Promise<Labrinth.Admin.Projects.ProjectListResponse> {
		return this.client.request<Labrinth.Admin.Projects.ProjectListResponse>('/admin/projects', {
			api: 'labrinth',
			version: 'internal',
			method: 'GET',
			params,
		})
	}

	public async get(id: string): Promise<Labrinth.Admin.Projects.AdminProject> {
		return this.client.request<Labrinth.Admin.Projects.AdminProject>(`/admin/projects/${id}`, {
			api: 'labrinth',
			version: 'internal',
			method: 'GET',
		})
	}

	public async changeOwner(
		id: string,
		request: Labrinth.Admin.Projects.ChangeOwnerRequest,
	): Promise<void> {
		return this.client.request(`/admin/projects/${id}/owner`, {
			api: 'labrinth',
			version: 'internal',
			method: 'PATCH',
			body: request,
		})
	}
}
