import { CopyrightIcon } from '@modrinth/assets'

import { projectHasCustomServerModpack } from '../../utils'
import customPackProhibitedMessage from '../messages/checklist/messages/reupload/custom-pack-prohibited.md'
import customPackVerificationMessage from '../messages/checklist/messages/reupload/custom-pack-verification.md'
import customPackVerificationListMessage from '../messages/checklist/messages/reupload/custom-pack-verification/list.md'
import identityVerificationMessage from '../messages/checklist/messages/reupload/identity-verification.md'
import identityVerificationServerMessage from '../messages/checklist/messages/reupload/identity-verification-server.md'
import insufficientForkMessage from '../messages/checklist/messages/reupload/insufficient-fork.md'
import missingAttributionMessage from '../messages/checklist/messages/reupload/missing-attribution.md'
import requestProofMessage from '../messages/checklist/messages/reupload/request-proof.md'
import requestProofServerMessage from '../messages/checklist/messages/reupload/request-proof-server.md'
import reuploadMessage from '../messages/checklist/messages/reupload/reupload.md'
import unclearForkMessage from '../messages/checklist/messages/reupload/unclear-fork.md'
import { issue, markdown, panel, section, text, toggle } from './component-builders/builders'
import { issueLocation } from './component-builders/locations'
import { issueTargets } from './component-builders/targets'

export const reuploadReuploadIssue = issue({
	id: 'reupload-reupload',
	title: '禁止重新上传',
	category: '项目整体',
	message: ({ getTextValue }) => {
		const msg = reuploadMessage

		if (!getTextValue('reupload-original-project') && !getTextValue('reupload-original-author')) {
			return msg.replaceAll('%ORIGINAL_PROJECT%%ORIGINAL_AUTHOR%', '来自其他创作者')
		} else if (
			getTextValue('reupload-original-project') &&
			!getTextValue('reupload-original-author')
		) {
			return msg
				.replaceAll('%ORIGINAL_PROJECT%', () => `来自 ${getTextValue('reupload-original-project')}`)
				.replaceAll('%ORIGINAL_AUTHOR%', '')
		} else if (
			!getTextValue('reupload-original-project') &&
			getTextValue('reupload-original-author')
		) {
			return msg
				.replaceAll('%ORIGINAL_PROJECT%', '')
				.replaceAll(
					'%ORIGINAL_AUTHOR%',
					() => `由 ${getTextValue('reupload-original-author')} 创作`,
				)
		} else {
			return msg
				.replaceAll('%ORIGINAL_PROJECT%', () => `来自 ${getTextValue('reupload-original-project')}`)
				.replaceAll(
					'%ORIGINAL_AUTHOR%',
					() => `、由 ${getTextValue('reupload-original-author')} 创作`,
				)
		}
	},
	suggestedStatus: 'rejected',
})

export const reuploadUnclearForkIssue = issue({
	id: 'reupload-unclear-fork',
	title: '分支关系不明确',
	category: '项目整体',
	message: unclearForkMessage,
	suggestedStatus: 'rejected',
	actions: [issueTargets.acknowledge('reply')],
})

export const reuploadInsufficientForkIssue = issue({
	id: 'reupload-insufficient-fork',
	title: '分支依据不足',
	category: '项目整体',
	message: insufficientForkMessage,
	suggestedStatus: 'rejected',
})

export const reuploadRequestProofIssue = issue({
	id: 'reupload-request-proof',
	title: '权限证明',
	category: '项目整体',
	message: requestProofMessage,
	suggestedStatus: 'rejected',
	actions: [issueTargets.acknowledge('reply')],
})

export const reuploadIdentityVerificationIssue = issue({
	id: 'reupload-identity-verification',
	title: '身份验证',
	category: '项目整体',
	message: ({ getTextValue }) =>
		identityVerificationMessage.replaceAll('%PLATFORM%', () => getTextValue('reupload-platform')),
	suggestedStatus: 'rejected',
})

export const reuploadIdentityVerificationServerIssue = issue({
	id: 'reupload-identity-verification-server',
	title: '服务器身份验证',
	category: '项目整体',
	message: ({ getTextValue }) => {
		const msg = identityVerificationServerMessage
		const contact = getTextValue('server-contact') || getTextValue('reupload-contact')
		if (contact.length > 0) {
			return msg.replaceAll('%CONTACT%', () => `，例如 \`${contact}\``)
		}
		return msg.replaceAll('%CONTACT%', '')
	},
	suggestedStatus: 'rejected',
})

export const reuploadRequestProofServerIssue = issue({
	id: 'reupload-request-proof-server',
	title: '服务器权限证明',
	category: '项目整体',
	message: requestProofServerMessage,
	suggestedStatus: 'rejected',
})

export const reuploadCustomPackProhibitedIssue = issue({
	id: 'reupload-custom-pack-prohibited',
	title: '违规的自定义整合包',
	category: '项目整体',
	message: ({ getMarkdownValue }) =>
		customPackProhibitedMessage.replaceAll(
			'%OVERRIDES%',
			() => getMarkdownValue('server-overrides') || getMarkdownValue('reupload-overrides'),
		),
	suggestedStatus: 'rejected',
})

export const reuploadMissingAttributionIssue = issue({
	id: 'reupload-missing-attribution',
	locations: [issueLocation('disclosures')],
	title: '缺少署名',
	category: '项目整体',
	message: missingAttributionMessage,
	suggestedStatus: 'rejected',
})

export const reuploadCustomPackVerificationIssue = issue({
	id: 'reupload-custom-pack-verification',
	title: '自定义整合包验证',
	category: '项目整体',
	message: ({ selected, getMarkdownValue }) =>
		[
			customPackVerificationMessage,
			selected.toggleIds.includes('reupload-list') || selected.toggleIds.includes('server-list')
				? customPackVerificationListMessage.replaceAll(
						'%OVERRIDES%',
						() => getMarkdownValue('server-overrides') || getMarkdownValue('reupload-overrides'),
					)
				: '',
		].join('\n'),
	suggestedStatus: 'rejected',
})

export const reuploadReviewPanel = panel({
	title: '重新上传',
	hint: '作者是否有适当的权限发布此项目？',
	icon: CopyrightIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e35ee711bf080d1a0a2cda3ff2ce997',
}).content(
	toggle({
		issue: reuploadReuploadIssue,
		label: '重新上传',
		shown: (ctx) => !ctx.projectV3.minecraft_server,
	}),

	toggle({
		issue: reuploadUnclearForkIssue,
		label: '分支关系不明确',
		shown: (ctx) => !ctx.projectV3.minecraft_server,
	}),
	toggle({
		issue: reuploadInsufficientForkIssue,
		label: '分支依据不足',
		shown: (ctx) => !ctx.projectV3.minecraft_server,
	}),
	toggle({
		issue: reuploadRequestProofIssue,
		label: '权限证明',
	}),
	toggle({
		issue: reuploadIdentityVerificationIssue,
		label: '验证身份',
		shown: (ctx) => !ctx.projectV3.minecraft_server,
	}),
	toggle({
		issue: reuploadIdentityVerificationServerIssue,
		label: '验证身份',
		shown: (ctx) => !!ctx.projectV3.minecraft_server,
	}),
	toggle({
		issue: reuploadRequestProofServerIssue,
		label: '重新上传的整合包',
		shown: (ctx) => projectHasCustomServerModpack(ctx.projectV3),
	}),
	toggle({
		issue: reuploadCustomPackProhibitedIssue,
		label: '禁止的覆盖项',
		shown: (ctx) => projectHasCustomServerModpack(ctx.projectV3),
	}),
	toggle({
		issue: reuploadMissingAttributionIssue,
		label: '缺少署名',
	}),
	toggle({
		issue: reuploadCustomPackVerificationIssue,
		label: '覆盖项验证',
		shown: (ctx) => projectHasCustomServerModpack(ctx.projectV3),
	}),
	section({
		shown: (ctx) =>
			ctx.selected.issueIds.includes(reuploadReuploadIssue.id) && !ctx.projectV3.minecraft_server,
	}).content(
		text({
			issue: reuploadReuploadIssue,
			id: 'reupload-original-project',
			label: '原项目标题',
			required: false,
		}),
		text({
			issue: reuploadReuploadIssue,
			id: 'reupload-original-author',
			label: '原项目作者',
			required: false,
		}),
	),
	section({
		shown: (ctx) =>
			ctx.selected.issueIds.includes(reuploadIdentityVerificationIssue.id) &&
			!ctx.projectV3.minecraft_server,
	}).content(
		text({
			issue: reuploadIdentityVerificationIssue,
			id: 'reupload-platform',
			label: '该项目还可以在哪里找到？',
			required: true,
		}),
	),
	section({
		shown: (ctx) =>
			ctx.selected.issueIds.includes(reuploadIdentityVerificationServerIssue.id) &&
			!!ctx.projectV3.minecraft_server,
	}).content(
		text({
			issue: reuploadIdentityVerificationServerIssue,
			id: 'reupload-contact',
			label: '已知的公开联系方式',
			required: false,
		}),
	),

	section({
		shown: (ctx) =>
			ctx.selected.issueIds.includes(reuploadCustomPackProhibitedIssue.id) &&
			projectHasCustomServerModpack(ctx.projectV3),
	}).content(
		markdown({
			issue: reuploadCustomPackProhibitedIssue,
			id: 'reupload-overrides',
			label: '禁止的覆盖项列表',
			required: true,
		}),
	),

	section({
		shown: (ctx) =>
			ctx.selected.issueIds.includes(reuploadCustomPackVerificationIssue.id) &&
			projectHasCustomServerModpack(ctx.projectV3),
	}).content(
		toggle({
			issue: reuploadCustomPackVerificationIssue,
			label: '列出覆盖项？',
			id: 'reupload-list',
			issueCardDisplay: {
				label: '重新上传：列出覆盖项？',
			},
		}),
		section({
			shown: ({ selected }) => selected.toggleIds.includes('reupload-list'),
		}).content(
			markdown({
				issue: reuploadCustomPackVerificationIssue,
				id: 'reupload-overrides',
				label: '添加覆盖项列表。',
				required: false,
			}),
		),
	),
)
