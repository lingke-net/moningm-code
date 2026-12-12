use anyhow::Result;
use serde::{Deserialize, Serialize};
use validator::Validate;

use crate::models::{
    exp::{
        ProjectComponentKind,
        component::{self, Component, ComponentEdit, ComponentQuery},
        project::{
            ProjectComponent, ProjectQueryContext, ProjectQueryRequirements,
        },
        version::{VersionComponent, VersionComponentKind},
    },
    ids::ProjectId,
};

/// A device system that an app version supports.
#[derive(
    Debug,
    Clone,
    Copy,
    PartialEq,
    Eq,
    PartialOrd,
    Ord,
    Hash,
    Serialize,
    Deserialize,
    utoipa::ToSchema,
    strum::IntoStaticStr,
    strum::EnumString,
    strum::EnumIter,
)]
#[serde(rename_all = "kebab-case")]
#[strum(
    serialize_all = "kebab-case",
    parse_err_ty = anyhow::Error,
    parse_err_fn = invalid_device_system
)]
pub enum DeviceSystem {
    WindowsX64,
    WindowsX86,
    WindowsArm,
    Macos,
    Linux,
}

impl DeviceSystem {
    pub fn as_str(&self) -> &'static str {
        self.into()
    }
}

fn invalid_device_system(value: &str) -> anyhow::Error {
    anyhow::anyhow!("invalid device system `{value}`")
}

/// Marker component for app projects.
#[derive(Debug, Clone, Serialize, Deserialize, Validate, utoipa::ToSchema)]
pub struct AppProject {}

#[derive(Debug, Clone, Serialize, Deserialize, Validate, utoipa::ToSchema)]
pub struct AppProjectEdit {}

#[derive(
    Debug, Clone, Default, Serialize, Deserialize, Validate, utoipa::ToSchema,
)]
pub struct AppProjectQuery {
    /// Device systems supported by at least one listed version of this app.
    pub device_systems: Vec<DeviceSystem>,
}

impl Component for AppProject {
    type EntityId = ProjectId;
    type Query = AppProjectQuery;
    type Edit = AppProjectEdit;
}

impl ComponentQuery for AppProjectQuery {
    type Component = AppProject;
    type Requirements = ProjectQueryRequirements;
    type Context = ProjectQueryContext;

    fn collect_requirements(
        _serial: &Self::Component,
        project_id: ProjectId,
        requirements: &mut Self::Requirements,
    ) {
        requirements.app_device_systems.insert(project_id);
    }

    fn populate(
        _serial: Self::Component,
        project_id: ProjectId,
        context: &Self::Context,
    ) -> Result<Self> {
        Ok(Self {
            device_systems: context
                .app_device_systems
                .get(&project_id)
                .cloned()
                .unwrap_or_default(),
        })
    }
}

impl ComponentEdit for AppProjectEdit {
    type Component = AppProject;

    fn create(self) -> Result<Self::Component> {
        Ok(AppProject {})
    }

    async fn apply_to(self, _component: &mut Self::Component) -> Result<()> {
        Ok(())
    }
}

impl ProjectComponent for AppProject {
    fn kind() -> ProjectComponentKind {
        ProjectComponentKind::App
    }
}

component::define! {
    #[derive(Debug, Clone, Serialize, Deserialize, Validate, utoipa::ToSchema)]
    /// Device systems supported by an app version.
    pub struct AppVersion: version {
        #[base(serde(default))]
        #[edit(serde(default))]
        #[create(required)]
        pub device_systems: Vec<DeviceSystem>,
    }
}

impl VersionComponent for AppVersion {
    fn kind() -> VersionComponentKind {
        VersionComponentKind::App
    }
}

#[cfg(test)]
mod tests {
    use super::DeviceSystem;

    #[test]
    fn device_system_names_are_kebab_case() {
        for (device_system, name) in [
            (DeviceSystem::WindowsX64, "windows-x64"),
            (DeviceSystem::WindowsX86, "windows-x86"),
            (DeviceSystem::WindowsArm, "windows-arm"),
            (DeviceSystem::Macos, "macos"),
            (DeviceSystem::Linux, "linux"),
        ] {
            assert_eq!(device_system.as_str(), name);
            assert_eq!(
                serde_json::to_value(device_system).unwrap(),
                serde_json::Value::String(name.to_owned())
            );
        }
    }
}
