import { ServerIcon } from '@modrinth/assets'

import { isTempHostAddress, projectHasCustomServerModpack } from '../../utils'
import excessiveLanguagesMessage from '../messages/checklist/messages/rules/excessive-languages.md'
import temporaryServerMessage from '../messages/checklist/messages/status-alerts/temporary-server.md'
import { issue, markdown, panel, section, text, toggle } from './component-builders/builders'
import { issueTargets } from './component-builders/targets'
import { metadataGameVersionsIssue } from './metadata'
import {
	reuploadCustomPackProhibitedIssue,
	reuploadCustomPackVerificationIssue,
	reuploadIdentityVerificationServerIssue,
	reuploadRequestProofServerIssue,
} from './reupload'

export const serversExcessiveLanguagesIssue = issue({
	id: 'servers-excessive-languages',
	title: '语言过多',
	category: '服务器信息',
	actions: [issueTargets.modifyServerLanguages()],
	message: excessiveLanguagesMessage,
	suggestedStatus: 'flagged',
})

export const tempServerIssue = issue({
	id: 'temp-server',
	title: '临时服务器',
	category: '服务器信息',
	message: temporaryServerMessage,
	suggestedStatus: 'flagged',
})

export const serverReviewPanel = panel({
	title: '服务器信息',
	hint: '项目的服务器信息是否存在问题？',
	icon: ServerIcon,
	guidanceUrl: '',
	shown: ({ projectV3 }) => !!projectV3.minecraft_server,
}).content(
	toggle({
		issue: serversExcessiveLanguagesIssue,
		label: '语言过多',
		id: 'server-excessive-languages',
	}),
	toggle({
		issue: reuploadIdentityVerificationServerIssue,
		label: '验证身份',
	}),
	toggle({
		issue: metadataGameVersionsIssue,
		label: '游戏版本',
	}),
	toggle({
		issue: tempServerIssue,
		label: '临时主机',
		shown: ({ projectV3 }) =>
			!!projectV3.minecraft_java_server &&
			!!projectV3.minecraft_java_server.address &&
			isTempHostAddress(projectV3.minecraft_java_server.address),
	}),
	section({
		shown: (ctx) =>
			ctx.selected.issueIds.includes(reuploadIdentityVerificationServerIssue.id) &&
			!!ctx.projectV3.minecraft_server,
	}).content(
		text({
			issue: reuploadIdentityVerificationServerIssue,
			id: 'server-contact',
			label: '已知的公开联系方式',
			required: false,
		}),
	),
	section({
		label: '自定义整合包',
		shown: (ctx) => projectHasCustomServerModpack(ctx.projectV3),
	}).content(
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
			issue: reuploadCustomPackVerificationIssue,
			label: '覆盖项验证',
			shown: (ctx) => projectHasCustomServerModpack(ctx.projectV3),
		}),
		section({
			shown: (ctx) =>
				ctx.selected.issueIds.includes(reuploadCustomPackProhibitedIssue.id) &&
				projectHasCustomServerModpack(ctx.projectV3),
		}).content(
			markdown({
				issue: reuploadCustomPackProhibitedIssue,
				id: 'server-overrides',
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
				id: 'server-list',
				issueCardDisplay: {
					label: '服务器信息：列出覆盖项？',
				},
			}),
			section({
				shown: ({ selected }) => selected.toggleIds.includes('server-list'),
			}).content(
				markdown({
					issue: reuploadCustomPackVerificationIssue,
					id: 'server-overrides',
					label: '添加覆盖项列表。',
					required: false,
				}),
			),
		),
	),
)
