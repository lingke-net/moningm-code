<template>
	<div class="flex flex-col gap-4">
		<p class="m-0 text-secondary">
			Select the operating systems and architectures this version runs on.
		</p>
		<div class="grid gap-2 sm:grid-cols-2">
			<label
				v-for="deviceSystem in DEVICE_SYSTEMS"
				:key="deviceSystem.value"
				class="flex cursor-pointer items-center gap-3 rounded-lg border border-solid border-divider bg-bg-raised p-3"
			>
				<input
					type="checkbox"
					:value="deviceSystem.value"
					:checked="selected.includes(deviceSystem.value)"
					@change="toggle(deviceSystem.value)"
				/>
				<span>{{ deviceSystem.label }}</span>
			</label>
		</div>
	</div>
</template>

<script setup lang="ts">
import type { Labrinth } from '@modrinth/api-client'

import { injectManageVersionContext } from '~/providers/version/manage-version-modal'

type DeviceSystem = Labrinth.Projects.v3.DeviceSystem

const DEVICE_SYSTEMS: { value: DeviceSystem; label: string }[] = [
	{ value: 'windows-x64', label: 'Windows x64' },
	{ value: 'windows-x86', label: 'Windows x86' },
	{ value: 'windows-arm', label: 'Windows ARM' },
	{ value: 'macos', label: 'macOS' },
	{ value: 'linux', label: 'Linux' },
]

const ctx = injectManageVersionContext()

const selected = computed(() => ctx.draftVersion.value.app?.device_systems ?? [])

function toggle(value: DeviceSystem) {
	const current = ctx.draftVersion.value.app?.device_systems ?? []
	const next = current.includes(value)
		? current.filter((item) => item !== value)
		: [...current, value]
	ctx.draftVersion.value.app = { device_systems: next }
}
</script>
