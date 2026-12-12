import type { Labrinth } from '@modrinth/api-client'
import { md } from '@modrinth/utils'

import suggestionMessage from './data/messages/checklist/messages/text-suggestion.md'

export function isValidProjectSlug(value: string) {
	return /^[a-zA-Z0-9._-]{3,64}$/.test(value)
}

export function generateUrlSlug(value: string) {
	return value
		.trim()
		.toLowerCase()
		.replaceAll(' ', '-')
		.replaceAll(/[^a-zA-Z0-9._-]/g, '')
		.replaceAll(/--+/gm, '-')
}

export function expandVariables(
	template: string,
	project: Labrinth.Projects.v2.Project,
	projectV3: Labrinth.Projects.v3.Project,
	variables?: Record<string, string>,
): string {
	variables ??= {
		...flattenStaticVariables(),
		...flattenProjectVariables(project),
		...flattenProjectV3Variables(projectV3),
	}

	return Object.entries(variables).reduce((result, [key, value]) => {
		const variable = `%${key}%`
		return result.replace(new RegExp(variable, 'g'), value)
	}, template)
}

export const licensesRequiringSource: string[] = [
	'GPL-2.0',
	'GPL-2.0+',
	'GPL-2.0-only',
	'GPL-2.0-or-later',
	'GPL-3.0',
	'GPL-3.0+',
	'GPL-3.0-only',
	'GPL-3.0-or-later',
	'LGPL-2.1',
	'LGPL-2.1+',
	'LGPL-2.1-only',
	'LGPL-2.1-or-later',
	'LGPL-3.0',
	'LGPL-3.0+',
	'LGPL-3.0-only',
	'LGPL-3.0-or-later',
	'AGPL-3.0',
	'AGPL-3.0+',
	'AGPL-3.0-only',
	'AGPL-3.0-or-later',
	'MPL-2.0',
]

export function licenseRequiresSource(licenseId: string): boolean {
	return licensesRequiringSource.includes(licenseId)
}

export function notSourceAsDistributed(projectTypes): boolean {
	return projectTypes.includes('mod') || projectTypes.includes('plugin')
}

export function promptSourceRequired(licenseId: string, projectTypes): boolean {
	return licenseRequiresSource(licenseId) && notSourceAsDistributed(projectTypes)
}

export function arrayOrNone(arr: string[]): string {
	return arr.length > 0 ? arr.join(', ') : '无'
}

export function formatProjectTypes(type: string, lower: boolean = false) {
	let value = type
	try {
		value = value
			.replaceAll('modpack', '整合包')
			.replaceAll('mod', '模组')
			.replaceAll('app', '软件')
			.replaceAll('resourcepack', '资源包')
			.replaceAll('datapack', '数据包')
			.replaceAll('plugin', '插件')
			.replaceAll('shader', '光影')
			.replaceAll('minecraft_java_server', '服务器')
			.replaceAll('minecraft_server', '服务器')
	} catch {
		return '无项目类型'
	}

	if (lower === true) value = value.toLowerCase()
	return value
}

export function requiresEnvironmentInfo(projectTypes): boolean {
	return projectTypes.includes('mod') || projectTypes.includes('modpack')
}

export function isTempHostAddress(address: string): boolean {
	return (
		address.includes('aternos') ||
		address.includes('minekeep') ||
		address.includes('minehut') ||
		address.includes('eagler')
	)
}

export function disclosureExists(
	disclosures: readonly Labrinth.Projects.v3.ProjectDisclosureData[],
	type: string,
): boolean {
	return disclosures.some((disclosure) => disclosure.type === type && !disclosure.deleted_at)
}

export function anyDisclosureHasText(
	disclosures: readonly Labrinth.Projects.v3.ProjectDisclosureData[],
): boolean {
	return disclosures.some((disclosure) => disclosureHasText(disclosure))
}

export function hasMissingAiUsage(
	disclosures: readonly Labrinth.Projects.v3.ProjectDisclosureData[],
	usages: readonly Labrinth.Projects.v3.AiUsage[] = ['code', 'assets', 'text'],
): boolean {
	return usages.some(
		(usage) =>
			!disclosures.some(
				(disclosure) =>
					disclosure.type === 'ai_content' &&
					!disclosure.deleted_at &&
					disclosure.uses.includes(usage),
			),
	)
}

export function disclosureHasText(disclosure: Labrinth.Projects.v3.ProjectDisclosureData): boolean {
	if (disclosure.deleted_at) return false
	if ('note' in disclosure && disclosure.note?.trim()) return true

	switch (disclosure.type) {
		case 'derivative_work':
			return disclosure.sources.some((source) =>
				[source.label, source.link, source.note].some((text) => text?.trim()),
			)
		case 'telemetry':
			return disclosure.data_collected.some((text) => text.trim())
		case 'paid_features':
			return disclosure.features.some((text) => text.trim())
		case 'system_interactions':
			return disclosure.interactions.some((text) => text.trim())
		default:
			return false
	}
}

export function projectHasCustomServerModpack(projectV3: Labrinth.Projects.v3.Project): boolean {
	return (
		!!projectV3.minecraft_server &&
		projectV3.minecraft_java_server?.content?.kind === 'modpack' &&
		projectV3.minecraft_java_server.content.project_id === projectV3.id
	)
}

const escapeHtml = md().utils.escapeHtml

export function messageWithOptionalSuggestion(message, fieldType: string, suggestion: string) {
	if (!suggestion.trim()) {
		return message
	} else {
		return (
			message +
			`\n` +
			suggestionMessage
				.replaceAll('%FIELD_TYPE%', () => fieldType.toLowerCase())
				.replaceAll(
					'%SUGGESTION%',
					() => `<copy-code>\n<pre>${escapeHtml(suggestion)}</pre>\n</copy-code>`,
				)
				.trim()
		)
	}
}

export function flattenStaticVariables(): Record<string, string> {
	const vars: Record<string, string> = {}

	vars[`RULES`] = `[Modrinth 内容规则](https://modrinth.com/legal/rules)`
	vars[`R1`] =
		`根据 [Modrinth 内容规则](https://modrinth.com/legal/rules#prohibited-content) 第 1 节`
	const rule1subs = 12
	for (let n = 1; n <= rule1subs; n++) {
		vars[`R1.${n}`] =
			`Per section 1.${n} of [Modrinth 内容规则](https://modrinth.com/legal/rules#prohibited-content)`
	}
	vars[`R2`] =
		`根据 [Modrinth 内容规则](https://modrinth.com/legal/rules#clear-and-honest-function) 第 2 节`
	vars[`R2.1`] =
		`根据 [Modrinth 内容规则](https://modrinth.com/legal/rules#general-expectations) 第 2.1 节`
	const rule2sub1subs = 3
	for (let n = 1; n <= rule2sub1subs; n++) {
		const l = String.fromCharCode(96 + n)
		vars[`R2.1${l}`] =
			`Per section 2.1${l} of [Modrinth 内容规则](https://modrinth.com/legal/rules#general-expectations)`
	}
	vars[`R2.2`] =
		`根据 [Modrinth 内容规则](https://modrinth.com/legal/rules#accessibility) 第 2.2 节`
	vars[`R3`] = `根据 [Modrinth 内容规则](https://modrinth.com/legal/rules#cheats-and-hacks) 第 3 节`
	const rule3subs = 3
	for (let n = 1; n <= rule3subs; n++) {
		vars[`R3.${n}`] =
			`Per section 3.${n} of [Modrinth 内容规则](https://modrinth.com/legal/rules#cheats-and-hacks)`
	}
	const rule3sub3subs = 6
	for (let n = 1; n <= rule3sub3subs; n++) {
		const l = String.fromCharCode(96 + n)
		vars[`R3.3${l}`] =
			`Per section 3.3${l} of [Modrinth 内容规则](https://modrinth.com/legal/rules#cheats-and-hacks)`
	}
	vars[`R4`] =
		`根据 [Modrinth 内容规则](https://modrinth.com/legal/rules#copyright-and-legality-of-content) 第 4 节`
	vars[`R5`] = `根据 [Modrinth 内容规则](https://modrinth.com/legal/rules#miscellaneous) 第 5 节`
	const rule5subs = 9
	for (let n = 1; n <= rule5subs; n++) {
		vars[`R5.${n}`] =
			`Per section 5.${n} of [Modrinth 内容规则](https://modrinth.com/legal/rules#miscellaneous)`
	}
	vars[`R6`] = `根据 [Modrinth 内容规则](https://modrinth.com/legal/rules#generative-ai) 第 6 节`
	vars[`R6.1`] =
		`根据 [Modrinth 内容规则](https://modrinth.com/legal/rules#disclosure-of-ai-generated-content) 第 6.1 节`
	const rule6sub1subs = 2
	for (let n = 1; n <= rule6sub1subs; n++) {
		const l = String.fromCharCode(96 + n)
		vars[`R6.1${l}`] =
			`Per section 6.1${l} of [Modrinth 内容规则](https://modrinth.com/legal/rules#disclosure-of-ai-generated-content)`
	}
	vars[`R6.2`] =
		`根据 [Modrinth 内容规则](https://modrinth.com/legal/rules#prohibited-usage-of-ai) 第 6.2 节`
	const rule6sub2subs = 4
	for (let n = 1; n <= rule6sub2subs; n++) {
		const l = String.fromCharCode(96 + n)
		vars[`R6.2${l}`] =
			`Per section 6.2${l} of [Modrinth 内容规则](https://modrinth.com/legal/rules#prohibited-usage-of-ai)`
	}
	vars[`TOS`] = `[使用条款](https://modrinth.com/legal/terms)`
	vars[`COPYRIGHT_POLICY`] = `[版权政策](https://modrinth.com/legal/copyright)`
	vars[`SUPPORT`] =
		`请访问 [Modrinth 帮助中心](https://support.modrinth.com/) and click the blue bubble to contact support.`
	vars[`MODPACK_PERMISSIONS_GUIDE`] =
		`our guide to [获取整合包授权](https://support.modrinth.com/en/articles/8797527)`
	vars[`MODPACKS_ON_MODRINTH`] =
		`[Modrinth 上的整合包](https://support.modrinth.com/en/articles/8802250)`
	vars[`ADVANCED_MARKDOWN`] =
		`[Markdown 格式指南](https://support.modrinth.com/en/articles/8801962)`
	vars[`DISCLOSURES_FAQ_FLINK`] =
		`[内容披露常见问题](https://support.modrinth.com/en/articles/16567675)`
	vars[`DISCLOSURES_FAQ_AI_CONTENT_LINK`] =
		`https://support.modrinth.com/en/articles/16567675#h_ec72dfca13`
	vars[`DISCLOSURES_FAQ_AI_CODE_LINK`] =
		`https://support.modrinth.com/en/articles/16567675#h_281356a403`
	vars[`DISCLOSURES_FAQ_AI_ASSETS_LINK`] =
		`https://support.modrinth.com/en/articles/16567675#h_e5f38e66a1`
	vars[`DISCLOSURES_FAQ_AI_TEXT_LINK`] =
		`https://support.modrinth.com/en/articles/16567675#h_6e56d3fe64`
	vars[`DISCLOSURES_FAQ_AI_FUNCTIONALITY_LINK`] =
		`https://support.modrinth.com/en/articles/16567675#h_9be39a38e2`
	vars[`DISCLOSURES_FAQ_ADS_LINK`] =
		`https://support.modrinth.com/en/articles/16567675#h_d486036510`
	vars[`DISCLOSURES_FAQ_PAID_LINK`] =
		`https://support.modrinth.com/en/articles/16567675#h_37c3b31394`
	vars[`DISCLOSURES_FAQ_TELEMETRY_LINK`] =
		`https://support.modrinth.com/en/articles/16567675#h_490dcf364b`
	vars[`DISCLOSURES_FAQ_TELEMETRY_CONSENT_LINK`] =
		`https://support.modrinth.com/en/articles/16567675#h_d209c4c04c`
	vars[`DISCLOSURES_FAQ_DERIVATIVE_LINK`] =
		`https://support.modrinth.com/en/articles/16567675#h_6422cc821e`
	vars[`DISCLOSURES_FAQ_PHOTOSENSITIVITY_LINK`] =
		`https://support.modrinth.com/en/articles/16567675#h_22ffae0bb1`
	vars[`DISCLOSURES_FAQ_EXTERNAL_LINK`] =
		`https://support.modrinth.com/en/articles/16567675#h_4a6264f07c`
	vars[`DISCLOSURES_FAQ_ARCHIVE_LINK`] =
		`https://support.modrinth.com/en/articles/16567675#h_76b62c699c`
	vars[`AI_USAGE_FLINK`] = `[AI 使用](https://support.modrinth.com/en/articles/16551575)`
	vars[`LICENSING_GUIDE`] =
		`our guide to [为你的模组选择许可证](https://modrinth.com/news/article/licensing-guide)`
	vars[`NEW_ENVIRONMENTS_LINK`] = `https://modrinth.com/news/article/new-environments`
	vars[`LEARN_MORE_ABOUT_SERVERS_FLINK`] =
		`[从新闻中了解更多服务器项目](https://modrinth.com/news/article/introducing-server-projects/)`
	vars[`SHARED_INSTANCES_FLINK`] = `[共享实例](https://modrinth.com/news/article/shared-instances/)`

	return vars
}

export function flattenProjectVariables(
	project: Labrinth.Projects.v2.Project,
): Record<string, string> {
	const vars: Record<string, string> = {}

	vars['PROJECT_ID'] = project.id
	vars['PROJECT_TYPE'] = project.project_type
	vars['PROJECT_SLUG'] = project.slug
	vars['PROJECT_TITLE'] = project.title
	vars['PROJECT_SUMMARY'] = project.description
	vars['PROJECT_STATUS'] = project.status
	vars['PROJECT_REQUESTED_STATUS'] = project.requested_status
	vars['PROJECT_MONETIZATION_STATUS'] = project.monetization_status
	vars['PROJECT_BODY'] = project.body

	vars['PROJECT_ICON_URL'] = project.icon_url || ''
	vars['PROJECT_ISSUES_URL'] = project.issues_url || '无'
	vars['PROJECT_SOURCE_URL'] = project.source_url || '无'
	vars['PROJECT_WIKI_URL'] = project.wiki_url || '无'
	vars['PROJECT_DISCORD_URL'] = project.discord_url || '无'

	vars['PROJECT_DOWNLOADS'] = project.downloads.toString()
	vars['PROJECT_FOLLOWERS'] = project.followers.toString()
	vars['PROJECT_COLOR'] = project.color?.toString() || ''

	vars['PROJECT_CLIENT_SIDE'] = project.client_side
	vars['PROJECT_SERVER_SIDE'] = project.server_side

	vars['PROJECT_TEAM'] = project.team || '无'
	vars['PROJECT_THREAD_ID'] = project.thread_id
	vars['PROJECT_ORGANIZATION'] = project.organization

	vars['PROJECT_PUBLISHED'] = project.published
	vars['PROJECT_UPDATED'] = project.updated
	vars['PROJECT_APPROVED'] = project.approved
	vars['PROJECT_QUEUED'] = project.queued

	vars['PROJECT_LICENSE_ID'] = project.license.id
	vars['PROJECT_LICENSE_NAME'] = project.license.name
	vars['PROJECT_LICENSE_URL'] = project.license.url || '无'

	vars['PROJECT_CATEGORIES'] = arrayOrNone(project.categories)
	vars['PROJECT_ADDITIONAL_CATEGORIES'] = arrayOrNone(project.additional_categories)
	vars['PROJECT_GAME_VERSIONS'] = arrayOrNone(project.game_versions)
	vars['PROJECT_LOADERS'] = arrayOrNone(project.loaders)
	vars['PROJECT_VERSIONS'] = arrayOrNone(project.versions)

	vars['PROJECT_CATEGORIES_COUNT'] = project.categories.length.toString()
	vars['PROJECT_GAME_VERSIONS_COUNT'] = project.game_versions.length.toString()
	vars['PROJECT_LOADERS_COUNT'] = project.loaders.length.toString()
	vars['PROJECT_VERSIONS_COUNT'] = project.versions.length.toString()
	vars['PROJECT_GALLERY_COUNT'] = (project.gallery?.length || 0).toString()
	vars['PROJECT_DONATION_URLS_COUNT'] = project.donation_urls.length.toString()

	project.donation_urls.forEach((donation, index) => {
		vars[`PROJECT_DONATION_${index}_ID`] = donation.id
		vars[`PROJECT_DONATION_${index}_PLATFORM`] = donation.platform
		vars[`PROJECT_DONATION_${index}_URL`] = donation.url
	})

	project.gallery?.forEach((image, index) => {
		vars[`PROJECT_GALLERY_${index}_URL`] = image.url
		vars[`PROJECT_GALLERY_${index}_TITLE`] = image.title || ''
		vars[`PROJECT_GALLERY_${index}_DESCRIPTION`] = image.description || ''
		vars[`PROJECT_GALLERY_${index}_FEATURED`] = image.featured.toString()
	})

	// Navigation related variables
	vars[`PROJECT_PERMANENT_LINK`] = `https://moningm.com/project/${project.id}`
	vars[`PROJECT_SETTINGS_LINK`] = `https://moningm.com/project/${project.id}/settings`
	vars[`PROJECT_SETTINGS_FLINK`] = `[设置](https://moningm.com/project/${project.id}/settings)`
	vars[`PROJECT_ICON_FLINK`] = `[图标](https://moningm.com/project/${project.id}/settings)`
	vars[`PROJECT_TITLE_FLINK`] = `[名称](https://moningm.com/project/${project.id}/settings)`
	vars[`PROJECT_SLUG_FLINK`] = `[链接](https://moningm.com/project/${project.id}/settings)`
	vars[`PROJECT_SUMMARY_FLINK`] = `[简介](https://moningm.com/project/${project.id}/settings)`
	vars[`PROJECT_ENVIRONMENT_FLINK`] =
		`[环境信息](https://moningm.com/project/${project.id}/settings/environment)` // Depreciated
	vars[`PROJECT_TAGS_LINK`] = `https://moningm.com/project/${project.id}/settings/tags`
	vars[`PROJECT_TAGS_FLINK`] = `[标签](https://moningm.com/project/${project.id}/settings/tags)`
	vars[`PROJECT_DESCRIPTION_LINK`] =
		`https://moningm.com/project/${project.id}/settings/description`
	vars[`PROJECT_DESCRIPTION_FLINK`] =
		`[描述](https://moningm.com/project/${project.id}/settings/description)`
	vars[`PROJECT_LICENSE_LINK`] = `https://moningm.com/project/${project.id}/settings/license`
	vars[`PROJECT_LICENSE_FLINK`] =
		`[许可证](https://moningm.com/project/${project.id}/settings/license)`
	vars[`PROJECT_LINKS_LINK`] = `https://moningm.com/project/${project.id}/settings/links`
	vars[`PROJECT_LINKS_FLINK`] =
		`[外部链接](https://moningm.com/project/${project.id}/settings/links)`
	vars[`PROJECT_GALLERY_LINK`] = `https://moningm.com/project/${project.id}/gallery`
	vars[`PROJECT_GALLERY_FLINK`] =
		`[相册](https://moningm.com/project/${project.id}/settings/gallery)`
	vars[`PROJECT_VERSIONS_LINK`] = `https://moningm.com/project/${project.id}/versions`
	vars[`PROJECT_VERSIONS_FLINK`] =
		`[版本](https://moningm.com/project/${project.id}/settings/versions)`
	vars[`PROJECT_MODERATION_LINK`] = `https://moningm.com/project/${project.id}/moderation`
	vars[`PROJECT_MODERATION_FLINK`] =
		`[审核面板](https://moningm.com/project/${project.id}/moderation)`
	vars[`PROJECT_SERVER_SETTINGS`] = `https://moningm.com/project/${project.id}/settings/server`
	vars[`PROJECT_SERVER_SETTINGS_FLINK`] =
		`[服务器设置](https://moningm.com/project/${project.id}/settings/server)`
	vars[`PROJECT_LANGUAGE_SETTINGS`] = `https://moningm.com/project/${project.id}/settings/server`
	vars[`PROJECT_LANGUAGE_SETTINGS_FLINK`] =
		`[语言设置](https://moningm.com/project/${project.id}/settings/server)`
	vars[`PROJECT_PERMISSIONS_LINK`] =
		`https://moningm.com/project/${project.id}/settings/permissions`
	vars[`PROJECT_PERMISSIONS_FLINK`] =
		`[权限设置](https://moningm.com/project/${project.id}/settings/permissions)`
	vars[`PROJECT_MONETIZATION_SETTINGS_LINK`] = `https://moningm.com/project/${project.id}/settings`
	vars[`PROJECT_MONETIZATION_SETTINGS_FLINK`] =
		`[收益化设置](https://moningm.com/project/${project.id}/settings)`
	vars[`PROJECT_CONTENT_DISCLOSURES_LINK`] =
		`https://moningm.com/project/${project.id}/settings/disclosures`
	vars[`PROJECT_CONTENT_DISCLOSURES_FLINK`] =
		`[内容披露](https://moningm.com/project/${project.id}/settings/disclosures)`

	return vars
}

export function flattenProjectV3Variables(
	projectV3: Labrinth.Projects.v3.Project,
): Record<string, string> {
	const vars: Record<string, string> = {}

	const environment = projectV3.environment ?? []
	vars['PROJECT_V3_ENVIRONMENT_COUNT'] = environment.length.toString()
	vars['PROJECT_V3_ALL_ENVIRONMENTS'] = environment.join(', ')

	environment.forEach((env, index) => {
		vars[`PROJECT_V3_ENVIRONMENT_${index}`] = env
	})

	vars['PROJECT_V3_REVIEW_STATUS'] = projectV3.side_types_migration_review_status
	vars['PROJECT_V3_TYPES'] = projectV3.project_types.join(', ')
	vars['PROJECT_TYPE_FORMATTED'] = formatProjectTypes(projectV3.project_types[0])
	vars['PROJECT_TYPE_FORMATTED_LOWER'] = formatProjectTypes(projectV3.project_types[0], true)
	vars['PROJECT_TYPES_FORMATTED'] = formatProjectTypes(projectV3.project_types.join(' / '))
	vars['PROJECT_TYPES_FORMATTED_LOWER'] = formatProjectTypes(
		projectV3.project_types.join(' / '),
		true,
	)

	vars['PROJECT_SITE_URL'] = projectV3.link_urls?.site?.url || '无'
	vars['PROJECT_STORE_URL'] = projectV3.link_urls?.store?.url || '无'

	vars['PROJECT_LANGUAGES'] = projectV3.minecraft_server?.languages?.toString() || '无'
	vars['PROJECT_LANGUAGE_COUNT'] = (projectV3.minecraft_server?.languages?.length || 0).toString()

	return vars
}
