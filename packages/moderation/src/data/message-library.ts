import type { Labrinth } from '@modrinth/api-client'

import { flattenProjectVariables, flattenStaticVariables } from '../utils'
import warning from './messages/checklist/messages/post-approval/issue-warning.md'
import deadline from './messages/checklist/messages/post-approval/missed-deadline.md'
import account from './messages/checklist/messages/status-alerts/account-issues.md'
import correctionsApplied from './messages/checklist/messages/status-alerts/corrections-applied.md'
import correctionsAppliedApproved from './messages/checklist/messages/status-alerts/corrections-applied-approved.md'
import demonetized from './messages/checklist/messages/status-alerts/demonetized.md'
import demonetizedModpack from './messages/checklist/messages/status-alerts/demonetized-modpack.md'
import sharedInstances from './messages/checklist/messages/status-alerts/private-use/note/shared-instance.md'
import privateProject from './messages/checklist/messages/status-alerts/private-use/project.md'
import privateServer from './messages/checklist/messages/status-alerts/private-use/server.md'
import serverUse from './messages/checklist/messages/status-alerts/server-use.md'
import malware from './messages/checklist/messages/tech-review/malware.md'

export interface MessageTemplate {
	label: string
	body: string
	fields?: { token: string; label: string }[]
}

export interface MessageLibraryContext {
	project: Labrinth.Projects.v3.Project
	projectV2: Labrinth.Projects.v2.Project
}

export interface MessageLibraryEntry extends MessageTemplate {
	shown?: (context: MessageLibraryContext) => boolean
}

export const messageLibrary: readonly MessageLibraryEntry[] = [
	{
		label: '已应用修正',
		body: correctionsApplied,
		shown: ({ project }) => project.status !== 'approved',
	},
	{
		label: '已应用修正',
		body: correctionsAppliedApproved,
		shown: ({ project }) => project.status === 'approved',
	},
	{
		label: '私人使用的项目',
		body: privateProject,
		shown: ({ project }) => !project.minecraft_server && !project.project_types.includes('modpack'),
	},
	{
		label: '私人使用的整合包',
		body: [privateProject.trimEnd(), sharedInstances.trimStart()].join('\n\n'),
		shown: ({ project }) => !project.minecraft_server && project.project_types.includes('modpack'),
	},
	{
		label: '私人使用的服务器',
		body: privateServer,
		shown: ({ project }) => !!project.minecraft_server,
	},
	{
		label: '服务器专用项目',
		body: serverUse,
		shown: ({ project }) => project.project_types.includes('modpack') && !project.minecraft_server,
	},
	{
		label: '已退出收益化的项目',
		body: demonetized,
		shown: ({ project }) =>
			project.monetization_status === 'force-demonetized' &&
			!project.project_types.includes('modpack') &&
			!project.minecraft_server,
	},
	{
		label: '已退出收益化的整合包',
		body: demonetizedModpack,
		shown: ({ project }) =>
			project.monetization_status === 'force-demonetized' &&
			project.project_types.includes('modpack') &&
			!project.minecraft_server,
	},
	{
		label: '审核通过后的问题警告',
		body: warning,
		shown: ({ project }) => project.status === 'approved',
	},
	{
		label: '错过审核期限',
		body: deadline,
		shown: ({ project }) => project.status === 'approved',
		fields: [{ token: '%STATUS%', label: '项目将被设置为什么状态？' }],
	},
	{ label: '账号问题', body: account },
	{ label: '恶意软件', body: malware },
]

export function getMessageTemplates(context: MessageLibraryContext): MessageTemplate[] {
	const variables = { ...flattenStaticVariables(), ...flattenProjectVariables(context.projectV2) }
	return messageLibrary
		.filter((template) => template.shown?.(context) ?? true)
		.map((template) => ({
			label: template.label,
			fields: template.fields,
			body: Object.entries(variables)
				.reduce((result, [key, value]) => result.replaceAll(`%${key}%`, () => value), template.body)
				.trim(),
		}))
}
