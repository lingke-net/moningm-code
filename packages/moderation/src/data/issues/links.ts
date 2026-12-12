import { LinkIcon } from '@modrinth/assets'
import { md } from '@modrinth/utils'

import discordExpiring from '../messages/checklist/messages/links/discord/expiring.md'
import discordInaccessible from '../messages/checklist/messages/links/discord/inaccessible.md'
import linksHeader from '../messages/checklist/messages/links/header.md'
import inaccessibleHeader from '../messages/checklist/messages/links/inaccessible-header.md'
import issuesDisabled from '../messages/checklist/messages/links/issues/disabled.md'
import misusedHeader from '../messages/checklist/messages/links/misused-header.md'
import sourceEmpty from '../messages/checklist/messages/links/source/empty.md'
import sourceInaccessible from '../messages/checklist/messages/links/source/inaccessible.md'
import wikiDisabled from '../messages/checklist/messages/links/wiki/disabled.md'
import { issue, panel, section, text, toggle } from './component-builders/builders'
import { issueTargets } from './component-builders/targets'

function linkSuggestionSection(linkType: string) {
	return section({
		shown: ({ selected }) => selected.toggleIds.some((id) => id.startsWith(`${linkType}-link:`)),
	}).content(
		text({
			id: `${linkType}-link-suggestion`,
			label: '建议的替换 URL',
			placeholder: 'https://',
		}),
	)
}

function linkMessageWithSuggestion(message: string, suggestion: string) {
	if (!suggestion) return message
	return `${message}\n    - 建议替换为：<inline-copy-code>${md().utils.escapeHtml(suggestion)}</inline-copy-code>`
}

export const linksIssue = issue({
	id: 'links',
	title: '项目链接无效',
	category: '链接',
	actions: [
		issueTargets.modifySelectedLinks(
			(platform, { getTextValue }) =>
				getTextValue(`${platform}-link-suggestion`).trim() || undefined,
		),
	],
	suggestedStatus: 'flagged',
	message: ({ projectV3, selected, getTextValue }) => {
		const toggleIds = new Set(selected.toggleIds)
		const inaccessibleItems: string[] = []
		const misusedItems: string[] = []

		for (const type of [
			'source',
			'discord',
			'issues',
			'wiki',
			'site',
			'store',
			'patreon',
			'bmac',
			'paypal',
			'github',
			'ko-fi',
			'other',
		] as const) {
			const field = `${type}-link`
			let inaccessibleSelected = toggleIds.has(`${field}:inaccessible`)
			const misusedSelected = toggleIds.has(`${field}:misused`)
			const notes: string[] = []
			let label: string

			switch (type) {
				case 'source':
					label = '源代码'
					if (inaccessibleSelected) notes.push(sourceInaccessible)
					if (toggleIds.has('source-link:empty')) {
						inaccessibleSelected = true
						notes.push(sourceEmpty)
					}
					break
				case 'discord':
					label = 'Discord 邀请'
					if (inaccessibleSelected) notes.push(discordInaccessible)
					if (toggleIds.has('discord-link:expiring')) {
						inaccessibleSelected = true
						notes.push(discordExpiring)
					}
					break
				case 'issues':
					label = '问题反馈'
					if (toggleIds.has('issues-link:disabled')) {
						inaccessibleSelected = true
						notes.push(issuesDisabled)
					}
					break
				case 'wiki':
					label = 'Wiki 页面'
					if (toggleIds.has('wiki-link:disabled')) {
						inaccessibleSelected = true
						notes.push(wikiDisabled)
					}
					break
				case 'site':
					label = '网站'
					break
				case 'store':
					label = '商店'
					break
				case 'patreon':
					label = 'Patreon'
					break
				case 'bmac':
					label = 'Buy Me A Coffee'
					break
				case 'paypal':
					label = 'PayPal'
					break
				case 'github':
					label = 'GitHub Sponsors'
					break
				case 'ko-fi':
					label = 'Ko-fi'
					break
				case 'other':
					label = '其他'
					break
				default:
					continue
			}

			if (!inaccessibleSelected && !misusedSelected) continue
			const url = projectV3.link_urls[type]?.url
			// "- Source code: `https://github.com/owner/repo`" or "- Source code"
			const item = url ? `- ${label}: \`${url}\`` : `- ${label}`
			const suggestion = getTextValue(`${field}-suggestion`).trim()
			if (inaccessibleSelected) {
				const uniqueNotes = [...new Set(notes.map((note) => note.trim()).filter(Boolean))]
				inaccessibleItems.push(
					linkMessageWithSuggestion([item, ...uniqueNotes].join('\n    - '), suggestion),
				)
			}
			if (misusedSelected) {
				misusedItems.push(inaccessibleSelected ? item : linkMessageWithSuggestion(item, suggestion))
			}
		}

		const sections: string[] = []
		if (inaccessibleItems.length) {
			sections.push(inaccessibleHeader.trim(), inaccessibleItems.join('\n\n'))
		}
		if (misusedItems.length) {
			sections.push(misusedHeader.trim(), misusedItems.join('\n\n'))
		}
		return sections.length ? [linksHeader.trim(), ...sections].join('\n\n') : ''
	},
})

function isHttpUrl(value: string | undefined): boolean {
	if (!value) return false
	try {
		const url = new URL(value)
		return url.protocol === 'https:' || url.protocol === 'http:'
	} catch {
		return false
	}
}

export const issuesReviewPanel = panel({
	title: '问题反馈',
	hint: '项目的链接是否准确且可访问？',
	icon: LinkIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e15ee711bf08013b36cd75cbf1a9177',
	shown: ({ projectV3 }) => isHttpUrl(projectV3.link_urls.issues?.url),
}).content(
	toggle({
		issue: linksIssue,
		id: 'issues-link:misused',
		issueCardDisplay: {
			label: '问题反馈：使用不当',
		},
		label: '使用不当',
	}),
	toggle({
		issue: linksIssue,
		id: 'issues-link:inaccessible',
		issueCardDisplay: {
			label: '问题反馈：无法访问',
		},
		label: '无法访问',
	}),
	toggle({
		issue: linksIssue,
		id: 'issues-link:disabled',
		label: '已禁用',
		issueCardDisplay: {
			group: '无法访问',
			label: '问题反馈：已禁用',
		},
	}),
	linkSuggestionSection('issues'),
)

export const sourceReviewPanel = panel({
	title: '源代码',
	hint: '项目的链接是否准确且可访问？',
	icon: LinkIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e15ee711bf08013b36cd75cbf1a9177',
	shown: ({ projectV3 }) => isHttpUrl(projectV3.link_urls.source?.url),
}).content(
	toggle({
		issue: linksIssue,
		id: 'source-link:misused',
		issueCardDisplay: { label: '源代码：使用不当' },
		label: '使用不当',
	}),
	toggle({
		issue: linksIssue,
		id: 'source-link:inaccessible',
		issueCardDisplay: { label: '源代码：无法访问' },
		label: '无法访问',
	}),
	toggle({
		issue: linksIssue,
		id: 'source-link:empty',
		label: '空仓库',
		issueCardDisplay: {
			group: '无法访问',
			label: '源代码：空仓库',
		},
	}),
	linkSuggestionSection('source'),
)

export const wikiReviewPanel = panel({
	title: 'Wiki 页面',
	hint: '项目的链接是否准确且可访问？',
	icon: LinkIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e15ee711bf08013b36cd75cbf1a9177',
	shown: ({ projectV3 }) => isHttpUrl(projectV3.link_urls.wiki?.url),
}).content(
	toggle({
		issue: linksIssue,
		id: 'wiki-link:misused',
		issueCardDisplay: { label: 'Wiki 页面：使用不当' },
		label: '使用不当',
	}),
	toggle({
		issue: linksIssue,
		id: 'wiki-link:inaccessible',
		issueCardDisplay: { label: 'Wiki 页面：无法访问' },
		label: '无法访问',
	}),
	toggle({
		issue: linksIssue,
		id: 'wiki-link:disabled',
		label: '已禁用',
		issueCardDisplay: {
			group: '无法访问',
			label: 'Wiki：已禁用',
		},
	}),
	linkSuggestionSection('wiki'),
)

export const discordReviewPanel = panel({
	title: 'Discord 邀请',
	hint: '项目的链接是否准确且可访问？',
	icon: LinkIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e15ee711bf08013b36cd75cbf1a9177',
	shown: ({ projectV3 }) => isHttpUrl(projectV3.link_urls.discord?.url),
}).content(
	toggle({
		issue: linksIssue,
		id: 'discord-link:misused',
		issueCardDisplay: { label: 'Discord 邀请：使用不当' },
		label: '使用不当',
	}),
	toggle({
		issue: linksIssue,
		id: 'discord-link:inaccessible',
		issueCardDisplay: { label: 'Discord 邀请：无法访问' },
		label: '无法访问',
	}),
	toggle({
		issue: linksIssue,
		id: 'discord-link:expiring',
		label: '即将失效',
		issueCardDisplay: {
			group: '无法访问',
			label: 'Discord：即将失效',
		},
	}),
	linkSuggestionSection('discord'),
)

export const siteReviewPanel = panel({
	title: '网站',
	hint: '项目的链接是否准确且可访问？',
	icon: LinkIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e15ee711bf08013b36cd75cbf1a9177',
	shown: ({ projectV3 }) => isHttpUrl(projectV3.link_urls.site?.url),
}).content(
	toggle({
		issue: linksIssue,
		id: 'site-link:misused',
		issueCardDisplay: { label: '网站：使用不当' },
		label: '使用不当',
	}),
	toggle({
		issue: linksIssue,
		id: 'site-link:inaccessible',
		issueCardDisplay: { label: '网站：无法访问' },
		label: '无法访问',
	}),
	linkSuggestionSection('site'),
)

export const storeReviewPanel = panel({
	title: '商店',
	hint: '项目的链接是否准确且可访问？',
	icon: LinkIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e15ee711bf08013b36cd75cbf1a9177',
	shown: ({ projectV3 }) => isHttpUrl(projectV3.link_urls.store?.url),
}).content(
	toggle({
		issue: linksIssue,
		id: 'store-link:misused',
		issueCardDisplay: { label: '商店：使用不当' },
		label: '使用不当',
	}),
	toggle({
		issue: linksIssue,
		id: 'store-link:inaccessible',
		issueCardDisplay: { label: '商店：无法访问' },
		label: '无法访问',
	}),
	linkSuggestionSection('store'),
)

export const patreonReviewPanel = panel({
	title: 'Patreon',
	hint: '项目的链接是否准确且可访问？',
	icon: LinkIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e15ee711bf08013b36cd75cbf1a9177',
	shown: ({ projectV3 }) => isHttpUrl(projectV3.link_urls.patreon?.url),
}).content(
	toggle({
		issue: linksIssue,
		id: 'patreon-link:misused',
		issueCardDisplay: { label: 'Patreon：使用不当' },
		label: '使用不当',
	}),
	toggle({
		issue: linksIssue,
		id: 'patreon-link:inaccessible',
		issueCardDisplay: { label: 'Patreon：无法访问' },
		label: '无法访问',
	}),
	linkSuggestionSection('patreon'),
)

export const bmacReviewPanel = panel({
	title: 'Buy Me A Coffee',
	hint: '项目的链接是否准确且可访问？',
	icon: LinkIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e15ee711bf08013b36cd75cbf1a9177',
	shown: ({ projectV3 }) => isHttpUrl(projectV3.link_urls.bmac?.url),
}).content(
	toggle({
		issue: linksIssue,
		id: 'bmac-link:misused',
		issueCardDisplay: { label: 'Buy Me A Coffee：使用不当' },
		label: '使用不当',
	}),
	toggle({
		issue: linksIssue,
		id: 'bmac-link:inaccessible',
		issueCardDisplay: { label: 'Buy Me A Coffee：无法访问' },
		label: '无法访问',
	}),
	linkSuggestionSection('bmac'),
)

export const paypalReviewPanel = panel({
	title: 'PayPal',
	hint: '项目的链接是否准确且可访问？',
	icon: LinkIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e15ee711bf08013b36cd75cbf1a9177',
	shown: ({ projectV3 }) => isHttpUrl(projectV3.link_urls.paypal?.url),
}).content(
	toggle({
		issue: linksIssue,
		id: 'paypal-link:misused',
		issueCardDisplay: { label: 'PayPal：使用不当' },
		label: '使用不当',
	}),
	toggle({
		issue: linksIssue,
		id: 'paypal-link:inaccessible',
		issueCardDisplay: { label: 'PayPal：无法访问' },
		label: '无法访问',
	}),
	linkSuggestionSection('paypal'),
)

export const githubReviewPanel = panel({
	title: 'GitHub Sponsors',
	hint: '项目的链接是否准确且可访问？',
	icon: LinkIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e15ee711bf08013b36cd75cbf1a9177',
	shown: ({ projectV3 }) => isHttpUrl(projectV3.link_urls.github?.url),
}).content(
	toggle({
		issue: linksIssue,
		id: 'github-link:misused',
		issueCardDisplay: { label: 'GitHub Sponsors：使用不当' },
		label: '使用不当',
	}),
	toggle({
		issue: linksIssue,
		id: 'github-link:inaccessible',
		issueCardDisplay: { label: 'GitHub Sponsors：无法访问' },
		label: '无法访问',
	}),
	linkSuggestionSection('github'),
)

export const koFiReviewPanel = panel({
	title: 'Ko-fi',
	hint: '项目的链接是否准确且可访问？',
	icon: LinkIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e15ee711bf08013b36cd75cbf1a9177',
	shown: ({ projectV3 }) => isHttpUrl(projectV3.link_urls['ko-fi']?.url),
}).content(
	toggle({
		issue: linksIssue,
		id: 'ko-fi-link:misused',
		issueCardDisplay: { label: 'Ko-fi：使用不当' },
		label: '使用不当',
	}),
	toggle({
		issue: linksIssue,
		id: 'ko-fi-link:inaccessible',
		issueCardDisplay: { label: 'Ko-fi：无法访问' },
		label: '无法访问',
	}),
	linkSuggestionSection('ko-fi'),
)

export const otherReviewPanel = panel({
	title: '其他',
	hint: '项目的链接是否准确且可访问？',
	icon: LinkIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e15ee711bf08013b36cd75cbf1a9177',
	shown: ({ projectV3 }) => isHttpUrl(projectV3.link_urls.other?.url),
}).content(
	toggle({
		issue: linksIssue,
		id: 'other-link:misused',
		issueCardDisplay: { label: '其他：使用不当' },
		label: '使用不当',
	}),
	toggle({
		issue: linksIssue,
		id: 'other-link:inaccessible',
		issueCardDisplay: { label: '其他：无法访问' },
		label: '无法访问',
	}),
	linkSuggestionSection('other'),
)
