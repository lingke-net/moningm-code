import { ScaleIcon } from '@modrinth/assets'

import metadataIssueMessage from '../messages/checklist/messages/post-approval/metadata-issue.md'
import metadataIssueDependenciesMessage from '../messages/checklist/messages/post-approval/metadata-issue/dependencies.md'
import metadataIssueLicenseMessage from '../messages/checklist/messages/post-approval/metadata-issue/license.md'
import metadataIssueLoadersMessage from '../messages/checklist/messages/post-approval/metadata-issue/loaders.md'
import metadataIssueMcVersionsMessage from '../messages/checklist/messages/post-approval/metadata-issue/mc-versions.md'
import { issue, panel, section, text, toggle } from './component-builders/builders'

export const postApprovalMetadataIssueIssue = issue({
	id: 'post-approval-metadata-issue',
	title: '审核通过后的元数据问题',
	category: '项目整体',
	message: ({ selected, getTextValue }) =>
		[
			metadataIssueMessage,
			selected.toggleIds.includes('post-approval-dependencies')
				? metadataIssueDependenciesMessage
						.replaceAll('%DEPENDENCY_NAME%', () => getTextValue('post-approval-name'))
						.replaceAll('%DEPENDENCY_LINK%', () => getTextValue('post-approval-link'))
				: '',
			selected.toggleIds.includes('post-approval-mc-versions')
				? metadataIssueMcVersionsMessage.replaceAll('%SPECIFICS%', () =>
						getTextValue('post-approval-mc-versions-specifics'),
					)
				: '',
			selected.toggleIds.includes('post-approval-loaders')
				? metadataIssueLoadersMessage.replaceAll('%SPECIFICS%', () =>
						getTextValue('post-approval-loaders-specifics'),
					)
				: '',
			selected.toggleIds.includes('post-approval-license') ? metadataIssueLicenseMessage : '',
		].join('\n'),
	suggestedStatus: 'approved',
})

export const postApprovalReviewPanel = panel({
	title: '审核通过后',
	hint: '是否需要发出警告、通知或下架处理？',
	icon: ScaleIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#3475ee711bf080c5a13cda0b1e4ae9ed',
	shown: ({ projectV3 }) => projectV3.status === 'approved',
}).content(
	toggle({
		issue: postApprovalMetadataIssueIssue,
		label: '元数据不正确',
	}),
	section({
		shown: (ctx) => ctx.selected.issueIds.includes(postApprovalMetadataIssueIssue.id),
	}).content(
		toggle({
			issue: postApprovalMetadataIssueIssue,
			label: '缺少依赖',
			id: 'post-approval-dependencies',
			issueCardDisplay: {
				label: '缺少依赖',
			},
		}),
		toggle({
			issue: postApprovalMetadataIssueIssue,
			label: '游戏版本',
			id: 'post-approval-mc-versions',
			issueCardDisplay: {
				label: '游戏版本',
			},
		}),
		toggle({
			issue: postApprovalMetadataIssueIssue,
			label: '加载器',
			id: 'post-approval-loaders',
			issueCardDisplay: {
				label: '加载器',
			},
		}),
		section({
			shown: ({ selected }) => selected.toggleIds.includes('post-approval-dependencies'),
		}).content(
			text({
				issue: postApprovalMetadataIssueIssue,
				id: 'post-approval-name',
				label: '依赖名称',
				required: true,
			}),
			text({
				issue: postApprovalMetadataIssueIssue,
				id: 'post-approval-link',
				label: '依赖链接',
				required: true,
			}),
		),
		section({
			shown: ({ selected }) => selected.toggleIds.includes('post-approval-mc-versions'),
		}).content(
			text({
				issue: postApprovalMetadataIssueIssue,
				id: 'post-approval-mc-versions-specifics',
				label: '游戏版本问题的更多细节？',
				required: false,
			}),
		),
		section({
			shown: ({ selected }) => selected.toggleIds.includes('post-approval-loaders'),
		}).content(
			text({
				issue: postApprovalMetadataIssueIssue,
				id: 'post-approval-loaders-specifics',
				label: '加载器问题的更多细节？',
				required: false,
			}),
		),
		toggle({
			issue: postApprovalMetadataIssueIssue,
			label: '许可证不一致',
			id: 'post-approval-license',
			issueCardDisplay: { label: '许可证不一致' },
		}),
	),
)
