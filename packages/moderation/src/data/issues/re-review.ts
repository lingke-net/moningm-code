import { RefreshCwIcon } from '@modrinth/assets'

import ignoredMessage from '../messages/checklist/messages/re-review/ignored.md'
import ignoredWarningMessage from '../messages/checklist/messages/re-review/ignored/warning.md'
import { issue, panel, toggle } from './component-builders/builders'
import type { Panel } from './component-builders/types'

export const reReviewIgnoredIssue = issue({
	id: 're-review-ignored',
	title: '无视了之前的审核',
	category: '项目整体',
	message: ({ selected }) =>
		[
			ignoredMessage,
			selected.toggleIds.includes('re-review-warning') ? ignoredWarningMessage : '',
		].join('\n'),
	suggestedStatus: ({ selected }) =>
		selected.toggleIds.includes('re-review-warning') ? 'rejected' : 'flagged',
})

export const reReviewReviewPanel = panel({
	title: '重新审核',
	hint: '作者是否无视了之前的审核消息？',
	icon: RefreshCwIcon,
	guidanceUrl: 'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892',
	shown: ({ wasReviewed, hasPreviousStructuredIssues }) =>
		wasReviewed && hasPreviousStructuredIssues,
}).content(
	toggle({
		issue: reReviewIgnoredIssue,
		label: '无视的问题',
	}),
	toggle({
		issue: reReviewIgnoredIssue,
		label: '多次无视',
		id: 're-review-warning',
		issueCardDisplay: {
			label: '多次无视',
		},
		shown: (ctx) => ctx.selected.issueIds.includes(reReviewIgnoredIssue.id),
	}),
)

export const reReviewMiscReviewPanel = {
	...reReviewReviewPanel,
	shown: ({ wasReviewed, hasPreviousStructuredIssues }) =>
		wasReviewed && !hasPreviousStructuredIssues,
} satisfies Panel
