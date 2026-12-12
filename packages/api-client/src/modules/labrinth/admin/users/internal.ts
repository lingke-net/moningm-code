import { AbstractModule } from '../../../../core/abstract-module'
import type { UploadHandle } from '../../../../types/upload'
import type { Labrinth } from '../../types'

export class LabrinthAdminUsersInternalModule extends AbstractModule {
	public getModuleID(): string {
		return 'labrinth_admin_users_internal'
	}

	public async list(
		params: {
			query?: string
			limit?: number
			offset?: number
		} = {},
	): Promise<Labrinth.Admin.Users.UserListResponse> {
		return this.client.request<Labrinth.Admin.Users.UserListResponse>('/admin/users', {
			api: 'labrinth',
			version: 'internal',
			method: 'GET',
			params,
		})
	}

	public async get(id: string): Promise<Labrinth.Admin.Users.AdminUser> {
		return this.client.request<Labrinth.Admin.Users.AdminUser>(`/admin/users/${id}`, {
			api: 'labrinth',
			version: 'internal',
			method: 'GET',
		})
	}

	public async edit(id: string, request: Labrinth.Admin.Users.EditAdminUserRequest): Promise<void> {
		return this.client.request(`/admin/users/${id}`, {
			api: 'labrinth',
			version: 'internal',
			method: 'PATCH',
			body: request,
		})
	}

	public uploadAvatar(id: string, file: File | Blob, ext: string): UploadHandle<void> {
		return this.client.upload<void>(`/admin/users/${id}/avatar`, {
			api: 'labrinth',
			version: 'internal',
			file,
			params: { ext },
		})
	}

	public async setRole(id: string, role: string): Promise<void> {
		return this.client.request(`/admin/users/${id}/role`, {
			api: 'labrinth',
			version: 'internal',
			method: 'PUT',
			body: { role },
		})
	}
}
