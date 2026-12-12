import type { ProjectReviewSlot } from './types'

export const reviewPanelLabels = {
	left: '项目详情',
	right: '右侧面板',
	description: '描述',
	gallery: '画廊',
	disclosures: '披露信息',
	permissions: '权限',
	versions: '版本',
	'tech-review': '技术审核',
	slicer: 'Slicer',
} satisfies Record<ProjectReviewSlot, string>
