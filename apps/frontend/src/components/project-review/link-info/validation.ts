import type { Labrinth } from '@modrinth/api-client'
import { normalizeProjectNagKind } from '@modrinth/moderation'

export type LinkValidationWarning = { code: string; text: string }

const fieldNames: Record<string, string> = {
	issues: '问题跟踪',
	source: '源码',
	wiki: 'Wiki',
	discord: 'Discord 邀请',
	site: '网站',
	store: '商店',
	license: '许可证',
	description: '简介',
	patreon: 'Patreon',
	bmac: 'Buy Me a Coffee',
	paypal: 'PayPal',
	github: 'GitHub 赞助',
	kofi: 'Ko-fi',
}

function warningText(details: Labrinth.Projects.v3.ProjectNag['details']) {
	const rawField = typeof details.field === 'string' ? details.field : 'other'
	const field = rawField === 'ko-fi' ? 'kofi' : rawField
	const name = fieldNames[field === 'ko-fi' ? 'kofi' : field] ?? 'donation'
	const otherField = typeof details.other_field === 'string' ? details.other_field : ''
	const otherName =
		otherField === 'description'
			? undefined
			: fieldNames[otherField === 'ko-fi' ? 'kofi' : otherField]
	const other = otherName ? otherName[0].toUpperCase() + otherName.slice(1) : '另一个字段'
	if (details.reason === 'unverifiable' && field === 'issues') {
		return '你的问题跟踪链接无法验证。请检查它是否可访问，以及用户能否在其中创建问题。'
	}
	switch (details.reason) {
		case 'global_blocklist_match':
			return `你的${name}链接使用了被禁止的域名。请移除或替换此链接。`
		case 'external_blocklist_match':
			return `你的${field}链接不被允许。请移除此链接，或将其替换为适合${field}链接类型的内容。`
		case 'wrong_field':
			return `你的${name}链接与该${name}链接类型不符。请移除或替换为正确的链接。`
		case 'ip_address':
			return `你的${name}链接使用了 IP 地址。请使用带域名的 URL。`
		case 'malformed':
			return `你的${name}链接无效。请输入完整的 HTTPS URL。`
		case 'not_in_allowlist':
			return `你的${name}链接可能不适合该链接类型。请确保其符合预期用途。`
		case 'duplicate':
			return `你的${name}链接也用于${other}。每个链接只应列出一次。`
		case 'download':
			return '不允许使用会触发下载的链接。请从简介中移除此类链接。'
		case 'discord_invite':
			return '你的 Discord 邀请无效、已过期，或不是指向服务器的邀请。请替换为有效的服务器邀请。'
		case 'source_repository':
			return '你的源码链接必须指向受支持托管平台上的仓库，或自托管的 Gitea/Forgejo 服务。'
		default:
			return `你的${name}链接无法验证。请检查它是否在线且可访问。`
	}
}

export function linkValidationWarnings(
	nags: readonly Labrinth.Projects.v3.ProjectNag[],
	field: string,
	url: string,
): LinkValidationWarning[] {
	return nags.flatMap((nag) => {
		if (nag.severity === 'suggestion' || normalizeProjectNagKind(nag.kind) !== 'link-validation')
			return []
		const details = nag.details
		if (typeof details.field === 'string' && details.field !== field) return []
		if (Array.isArray(details.fields) && !details.fields.includes(field)) return []
		if (typeof details.gallery_index === 'number' || typeof details.url !== 'string') return []
		try {
			if (new URL(details.url).href !== new URL(url).href) return []
		} catch {
			return []
		}
		return [
			{
				code: `link-validation:${JSON.stringify([details.field, details.url, details.reason])}`,
				text: warningText(details),
			},
		]
	})
}
