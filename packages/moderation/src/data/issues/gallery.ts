import type { Labrinth } from '@modrinth/api-client'
import { ImageIcon } from '@modrinth/assets'
import { md } from '@modrinth/utils'

import insufficientMessage from '../messages/checklist/messages/gallery/insufficient.md'
import notRelevantMessage from '../messages/checklist/messages/gallery/not-relevant.md'
import showcaseClarityMessage from '../messages/checklist/messages/gallery/showcase-clarity.md'
import { issue, panel, toggle } from './component-builders/builders'
import { selectedGalleryImages } from './component-builders/gallery-images'
import { issueLocation } from './component-builders/locations'
import { IssuePriority } from './component-builders/priority'
import { issueTargets } from './component-builders/targets'
import { rulesAiImagesIssue } from './rules'

const escapeHtml = md().utils.escapeHtml

export const galleryInsufficientIssue = issue({
	id: 'gallery-insufficient',
	title: '相册图片不足',
	category: '相册',
	actions: [issueTargets.addGalleryImages()],
	message: insufficientMessage,
	suggestedStatus: 'flagged',
	priority: IssuePriority.Rules + 1,
})

export const galleryNotRelevantIssue = issue({
	id: 'gallery-not-relevant',
	title: '相册图片不相关',
	category: '相册',
	actions: ({ projectV3, selected, sendIssuesAsThreadMessage }) => {
		if (sendIssuesAsThreadMessage) return []
		const keys = new Set((selected.items['gallery-image'] ?? []).map(({ key }) => key))
		const imageIds = projectV3.gallery.flatMap((image) =>
			image.id !== undefined && keys.has(String(image.id)) ? [image.id] : [],
		)
		return imageIds.length ? [issueTargets.removeGalleryImages(imageIds)] : []
	},
	message: (context) => {
		const entries = selectedGalleryImages(context).map(
			(image) =>
				`<image-viewer src="${escapeHtml(image.raw_url || image.url)}" alt="${escapeHtml(image.name ?? '')}" />`,
		)
		const list = entries.length ? `请移除以下图片：\n${entries.join('\n')}` : ''
		return notRelevantMessage.replace('%GALLERY_IMAGES%', list).trimEnd()
	},
	suggestedStatus: 'flagged',
})

export const galleryShowcaseClarityIssue = issue({
	id: 'gallery-showcase-clarity',
	locations: [issueLocation('gallery')],
	title: '相册展示不清晰',
	category: '相册',
	message: showcaseClarityMessage,
	suggestedStatus: 'rejected',
	priority: IssuePriority.Rules,
})

export function galleryImageReviewPanel(
	image: Labrinth.Projects.v3.GalleryItem,
	imageNumber: number,
) {
	const imageLabel = image.name ?? `相册图片 ${imageNumber}`
	return panel({
		parent: 'gallery',
		title: imageLabel,
		hint: '项目的相册图片是否充分？',
		icon: ImageIcon,
		guidanceUrl:
			'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e15ee711bf08096828bd1c3f24d8b8e',
	}).content(
		toggle({
			issue: galleryNotRelevantIssue,
			label: '不相关',
			issueCardDisplay: {
				label: imageLabel,
				icon: () => image.url,
				group: '不相关图片',
				dropdownSection: '相册图片',
			},
		}),

		toggle({
			issue: rulesAiImagesIssue,
			label: 'AI 图片',
			issueCardDisplay: {
				label: imageLabel,
				icon: () => image.url,
				group: 'AI 图片',
				dropdownSection: '相册图片',
			},
		}),
	)
}

export const galleryReviewPanel = panel({
	title: '相册',
	hint: '项目的相册图片是否充分？',
	icon: ImageIcon,
	guidanceUrl:
		'https://www.notion.so/2e15ee711bf080e4a41df61bbab49892#2e15ee711bf08096828bd1c3f24d8b8e',
}).content(
	toggle({ issue: galleryInsufficientIssue, label: '不充分' }),
	toggle({
		issue: galleryShowcaseClarityIssue,
		label: '展示清晰度',
	}),
)
