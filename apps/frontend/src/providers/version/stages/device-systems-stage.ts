import { LeftArrowIcon, RightArrowIcon } from '@modrinth/assets'
import type { StageConfigInput } from '@modrinth/ui'
import { markRaw } from 'vue'

import DeviceSystemsStage from '~/components/ui/create-project-version/stages/DeviceSystemsStage.vue'

import type { ManageVersionContextValue } from '../manage-version-modal'

export const stageConfig: StageConfigInput<ManageVersionContextValue> = {
	id: 'add-device-systems',
	stageContent: markRaw(DeviceSystemsStage),
	title: () => 'Device systems',
	skip: (ctx) => !ctx.isAppProject.value,
	cannotNavigateForward: (ctx) => (ctx.draftVersion.value.app?.device_systems?.length ?? 0) === 0,
	leftButtonConfig: (ctx) => ({
		label: 'Back',
		icon: LeftArrowIcon,
		onClick: () => ctx.modal.value?.prevStage(),
	}),
	rightButtonConfig: (ctx) => ({
		label: ctx.getNextLabel(),
		icon: RightArrowIcon,
		iconPosition: 'after',
		disabled: (ctx.draftVersion.value.app?.device_systems?.length ?? 0) === 0,
		onClick: () => ctx.modal.value?.nextStage(),
	}),
}
