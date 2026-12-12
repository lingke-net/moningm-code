import { ListBulletedIcon } from '@modrinth/assets'
import { md } from '@modrinth/utils'

import aiGeneratedMessage from '../messages/checklist/messages/rules/ai-generated.md'
import aiGeneratedForkMessage from '../messages/checklist/messages/rules/ai-generated-fork.md'
import aiImagesMessage from '../messages/checklist/messages/rules/ai-images.md'
import aiImagesTargetedMessage from '../messages/checklist/messages/rules/ai-images-targeted.md'
import cheatOrHackAdvertisingMessage from '../messages/checklist/messages/rules/cheat-or-hack-advertising.md'
import paidAccessServerMessage from '../messages/checklist/messages/rules/paid-access-server.md'
import prohibitedContentDiscriminatoryMessage from '../messages/checklist/messages/rules/prohibited-content/discriminatory.md'
import prohibitedContentFalseEndorsementMessage from '../messages/checklist/messages/rules/prohibited-content/false-endorsement.md'
import prohibitedContentHarmfulMessage from '../messages/checklist/messages/rules/prohibited-content/harmful.md'
import prohibitedContentIllegalActivityMessage from '../messages/checklist/messages/rules/prohibited-content/illegal-activity.md'
import prohibitedContentIllegalActivityPiracyMessage from '../messages/checklist/messages/rules/prohibited-content/illegal-activity/piracy.md'
import prohibitedContentImpersonationMessage from '../messages/checklist/messages/rules/prohibited-content/impersonation.md'
import prohibitedContentIpInfringementMessage from '../messages/checklist/messages/rules/prohibited-content/ip-infringement.md'
import prohibitedContentLegalRightsMessage from '../messages/checklist/messages/rules/prohibited-content/legal-rights.md'
import prohibitedContentMisleadingMessage from '../messages/checklist/messages/rules/prohibited-content/misleading.md'
import prohibitedContentMojangBypassMessage from '../messages/checklist/messages/rules/prohibited-content/mojang-bypass.md'
import prohibitedContentObjectionableMessage from '../messages/checklist/messages/rules/prohibited-content/objectionable.md'
import prohibitedContentProfanityMessage from '../messages/checklist/messages/rules/prohibited-content/profanity.md'
import prohibitedContentUndisclosedUploadMessage from '../messages/checklist/messages/rules/prohibited-content/undisclosed-upload.md'
import prohibitedContentHeaderMessage from '../messages/checklist/messages/rules/prohibited-content-header.md'
import serverSideOptInAimBotMessage from '../messages/checklist/messages/rules/server-side-opt-in/aim-bot.md'
import serverSideOptInHidingModsMessage from '../messages/checklist/messages/rules/server-side-opt-in/hiding-mods.md'
import serverSideOptInItemDuplicationMessage from '../messages/checklist/messages/rules/server-side-opt-in/item-duplication.md'
import serverSideOptInMovementMessage from '../messages/checklist/messages/rules/server-side-opt-in/movement.md'
import serverSideOptInPvpMessage from '../messages/checklist/messages/rules/server-side-opt-in/pvp.md'
import serverSideOptInXRayMessage from '../messages/checklist/messages/rules/server-side-opt-in/x-ray.md'
import serverSideOptInHeaderMessage from '../messages/checklist/messages/rules/server-side-opt-in-header.md'
import serverSideOptInHeaderListlessMessage from '../messages/checklist/messages/rules/server-side-opt-in-header-listless.md'
import serverSideOptOutMessage from '../messages/checklist/messages/rules/server-side-opt-out.md'
import { issue, panel, section, select, toggle } from './component-builders/builders'
import { selectedGalleryImages } from './component-builders/gallery-images'
import { IssuePriority } from './component-builders/priority'
import { issueTargets } from './component-builders/targets'
import type { IssueAction } from './component-builders/types'

const escapeHtml = md().utils.escapeHtml

const optInTypes = ['X-ray', 'Aimbot', 'Movement', 'PvP', 'Hiding', 'Dupes']

const optInTypeLabels: Record<string, string> = {
	'X-ray': 'X 光透视',
	Aimbot: '自动瞄准',
	Movement: '移动',
	PvP: 'PvP',
	Hiding: '隐藏',
	Dupes: '物品复制',
}

export const rulesPaidAccessServerIssue = issue({
	id: 'rules-paid-access-server',
	title: '付费访问服务器',
	category: '项目整体',
	message: paidAccessServerMessage,
	suggestedStatus: 'rejected',
})

export const rulesCheatOrHackAdvertisingIssue = issue({
	id: 'rules-cheat-or-hack-advertising',
	title: '宣传作弊或外挂',
	category: '项目整体',
	message: cheatOrHackAdvertisingMessage,
	suggestedStatus: 'rejected',
})

export const rulesServerSideOptOutIssue = issue({
	id: 'rules-server-side-opt-out',
	title: '需要服务端主动退出',
	category: '项目整体',
	message: serverSideOptOutMessage,
	suggestedStatus: 'flagged',
})

export const rulesAiGeneratedIssue = issue({
	id: 'rules-ai-generated',
	priority: IssuePriority.Alerts,
	title: 'AI 生成内容',
	category: '项目整体',
	message: ({ selected }) =>
		selected.toggleIds.includes('rules-ai-fork') ? aiGeneratedForkMessage : aiGeneratedMessage,
	actions: [issueTargets.acknowledge('reply')],
	suggestedStatus: ({ selected }) =>
		selected.toggleIds.includes('rules-ai-fork') ? 'rejected' : 'flagged',
})

export const rulesAiImagesIssue = issue({
	id: 'rules-ai-images',
	title: '违规图片',
	category: '项目整体',
	actions: ({ projectV3, selected, sendIssuesAsThreadMessage }) => {
		if (sendIssuesAsThreadMessage) return []
		const keys = new Set((selected.items['gallery-image'] ?? []).map(({ key }) => key))
		const imageIds = projectV3.gallery.flatMap((image) =>
			image.id !== undefined && keys.has(String(image.id)) ? [image.id] : [],
		)
		const actions: IssueAction[] = []
		if (selected.toggleIds.includes('description-ai-images')) {
			actions.push(issueTargets.modifyDescription())
		}
		if (selected.toggleIds.includes('icon-ai-images')) {
			actions.push(issueTargets.modifyIcon())
		}
		if (imageIds.length) {
			actions.push(issueTargets.removeGalleryImages(imageIds))
		}
		return actions
	},
	message: (context) => {
		const { projectV3, selected } = context
		const entries: string[] = []
		const settingsUrl = `https://moningm.com/project/${encodeURIComponent(projectV3.id)}/settings`
		if (selected.toggleIds.includes('icon-ai-images')) {
			const image = projectV3.icon_url
				? `<image-viewer src="${escapeHtml(projectV3.icon_url)}" alt="" />`
				: ''
			entries.push(`[项目图标](${settingsUrl})\n${image}`)
		}
		const images = selectedGalleryImages(context)
		if (images.length) {
			const previews = images.map(
				(image) =>
					`<image-viewer src="${escapeHtml(image.raw_url || image.url)}" alt="${escapeHtml(image.name ?? '')}" />`,
			)
			entries.push(`[相册](${settingsUrl}/gallery)\n${previews.join('\n')}`)
		}
		if (selected.toggleIds.includes('description-ai-images')) {
			entries.push(`[描述](${settingsUrl}/description)\n\n请移除描述中的违规图片。`)
		}
		if (!entries.length) return aiImagesMessage.trimEnd()
		const locations = `：\n\n${entries.join('\n\n')}`
		return aiImagesTargetedMessage.replace('%AI_IMAGE_LOCATIONS%', locations).trimEnd()
	},
	suggestedStatus: 'flagged',
})

const prohibitedContentMessages: Record<string, string> = {
	'rules-prohibited-content-objectionable': prohibitedContentObjectionableMessage,
	'rules-prohibited-content-discriminatory': prohibitedContentDiscriminatoryMessage,
	'rules-prohibited-content-ip-infringement': prohibitedContentIpInfringementMessage,
	'rules-prohibited-content-legal-rights': prohibitedContentLegalRightsMessage,
	'rules-prohibited-content-illegal-activity': prohibitedContentIllegalActivityMessage,
	'rules-prohibited-content-illegal-activity-piracy': prohibitedContentIllegalActivityPiracyMessage,
	'rules-prohibited-content-harmful': prohibitedContentHarmfulMessage,
	'rules-prohibited-content-misleading': prohibitedContentMisleadingMessage,
	'rules-prohibited-content-impersonation': prohibitedContentImpersonationMessage,
	'rules-prohibited-content-false-endorsement': prohibitedContentFalseEndorsementMessage,
	'rules-prohibited-content-profanity': prohibitedContentProfanityMessage,
	'rules-prohibited-content-undisclosed-upload': prohibitedContentUndisclosedUploadMessage,
	'rules-prohibited-content-mojang-bypass': prohibitedContentMojangBypassMessage,
}

export const rulesProhibitedContentIssue = issue({
	id: 'rules-prohibited-content',
	title: '违规内容',
	category: '项目整体',
	message: ({ selected }) =>
		[
			prohibitedContentHeaderMessage,
			...Object.entries(prohibitedContentMessages)
				.filter(([id]) => selected.toggleIds.includes(id))
				.map(([, message]) => message),
		].join('\n'),
	suggestedStatus: 'rejected',
})

const serverSideOptInMessages: Record<string, string> = {
	'rules-server-side-opt-in-x-ray': serverSideOptInXRayMessage,
	'rules-server-side-opt-in-aimbot': serverSideOptInAimBotMessage,
	'rules-server-side-opt-in-movement': serverSideOptInMovementMessage,
	'rules-server-side-opt-in-pvp': serverSideOptInPvpMessage,
	'rules-server-side-opt-in-hiding': serverSideOptInHidingModsMessage,
	'rules-server-side-opt-in-dupes': serverSideOptInItemDuplicationMessage,
}

export const rulesServerSideOptInIssue = issue({
	id: 'rules-server-side-opt-in',
	title: '需要服务端主动加入',
	category: '项目整体',
	message: (ctx) =>
		ctx.getSelectValues('rules-server-side-opt-in-features').length > 0
			? [
					serverSideOptInHeaderMessage,
					...Object.entries(serverSideOptInMessages)
						.filter(([id]) => ctx.getSelectValues('rules-server-side-opt-in-features').includes(id))
						.map(([, message]) => message),
				].join('\n')
			: serverSideOptInHeaderListlessMessage,
	suggestedStatus: 'rejected',
})

export const rulesReviewPanel = panel({
	title: '规则遵守',
	hint: '该项目是否违反了规则？',
	icon: ListBulletedIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e35ee711bf080709084f6269835607f',
}).content(
	section().content(
		toggle({
			issue: rulesPaidAccessServerIssue,
			label: '付费访问服务器',
			shown: ({ projectV3 }) => !!projectV3.minecraft_server,
		}),
		toggle({
			issue: rulesCheatOrHackAdvertisingIssue,
			label: '作弊',
		}),
		toggle({
			issue: rulesServerSideOptOutIssue,
			label: '选择退出',
			id: 'rules-server-side-opt-out',
			unselectToggles: ['rules-server-side-opt-in'],
		}),
		toggle({
			issue: rulesServerSideOptInIssue,
			label: '选择加入',
			id: 'rules-server-side-opt-in',
			unselectToggles: ['rules-server-side-opt-out'],
		}),
		toggle({
			issue: rulesAiGeneratedIssue,
			label: 'AI 生成',
		}),
		toggle({
			issue: rulesAiImagesIssue,
			label: 'AI 图片',
		}),
		toggle({
			issue: rulesProhibitedContentIssue,
			label: '违规内容',
		}),
	),
	section({
		label: '该项目违反了哪些规则？',
		shown: ({ selected }) => selected.issueIds.includes(rulesAiGeneratedIssue.id),
	}).content(
		toggle({
			issue: rulesAiGeneratedIssue,
			label: 'AI 分支',
			id: 'rules-ai-fork',
			issueCardDisplay: {
				label: 'AI 分支',
				group: 'AI 分支',
			},
		}),
	),
	section({
		label: '该项目违反了哪些规则？',
		shown: ({ selected }) => selected.issueIds.includes(rulesProhibitedContentIssue.id),
	}).content(
		toggle({
			issue: rulesProhibitedContentIssue,
			label: '令人反感',
			id: 'rules-prohibited-content-objectionable',
			issueCardDisplay: {
				label: '令人反感',
			},
		}),
		toggle({
			issue: rulesProhibitedContentIssue,
			label: '歧视或露骨内容',
			id: 'rules-prohibited-content-discriminatory',
			issueCardDisplay: {
				label: '歧视或露骨内容',
			},
		}),
		toggle({
			issue: rulesProhibitedContentIssue,
			label: '侵犯知识产权',
			id: 'rules-prohibited-content-ip-infringement',
			issueCardDisplay: {
				label: '侵犯知识产权',
			},
		}),
		toggle({
			issue: rulesProhibitedContentIssue,
			label: '侵犯权利',
			id: 'rules-prohibited-content-legal-rights',
			issueCardDisplay: {
				label: '侵犯权利',
			},
		}),
		toggle({
			issue: rulesProhibitedContentIssue,
			label: '非法活动',
			id: 'rules-prohibited-content-illegal-activity',
			issueCardDisplay: {
				label: '非法活动',
			},
		}),
		toggle({
			issue: rulesProhibitedContentIssue,
			label: '有害或欺骗性',
			id: 'rules-prohibited-content-harmful',
			issueCardDisplay: {
				label: '有害或欺骗性',
			},
		}),
		toggle({
			issue: rulesProhibitedContentIssue,
			label: '误导性表述',
			id: 'rules-prohibited-content-misleading',
			issueCardDisplay: {
				label: '误导性表述',
			},
		}),
		toggle({
			issue: rulesProhibitedContentIssue,
			label: '冒充他人',
			id: 'rules-prohibited-content-impersonation',
			issueCardDisplay: {
				label: '冒充他人',
			},
		}),
		toggle({
			issue: rulesProhibitedContentIssue,
			label: '虚假背书',
			id: 'rules-prohibited-content-false-endorsement',
			issueCardDisplay: {
				label: '虚假背书',
			},
		}),
		toggle({
			issue: rulesProhibitedContentIssue,
			label: '粗俗语言',
			id: 'rules-prohibited-content-profanity',
			issueCardDisplay: {
				label: '粗俗语言',
			},
		}),
		toggle({
			issue: rulesProhibitedContentIssue,
			label: '未披露的数据上传',
			id: 'rules-prohibited-content-undisclosed-upload',
			issueCardDisplay: {
				label: '未披露的数据上传',
			},
		}),
		toggle({
			issue: rulesProhibitedContentIssue,
			label: '绕过 Mojang 验证',
			id: 'rules-prohibited-content-mojang-bypass',
			issueCardDisplay: {
				label: '绕过 Mojang 验证',
			},
		}),
	),
	section({
		shown: ({ selected }) => selected.issueIds.includes(rulesServerSideOptInIssue.id),
	}).content(
		select({
			issue: rulesServerSideOptInIssue,
			label: '哪些功能需要服务端主动加入？',
			id: 'rules-server-side-opt-in-features',
			multiple: true,
			required: true,
			options: () =>
				optInTypes.map((type) => ({
					value: `rules-server-side-opt-in-${type.toLowerCase()}`,
					label: optInTypeLabels[type] ?? type,
				})),
		}),
	),
	section({
		label: '可能涉及哪种非法活动？',
		shown: ({ selected }) =>
			selected.toggleIds.includes('rules-prohibited-content-illegal-activity'),
	}).content(
		toggle({
			issue: rulesProhibitedContentIssue,
			label: '盗版',
			id: 'rules-prohibited-content-illegal-activity-piracy',
			issueCardDisplay: {
				label: '盗版',
			},
		}),
	),
)
