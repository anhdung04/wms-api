export namespace NSMember {
  export enum EStatus {
    INACTIVE = "INACTIVE",
    ACTIVE = "ACTIVE",
    LOCKED = "LOCKED",
  }
  export enum EAuthProviderType {
    EMAIL = "EMAIL",
    APE = "APE",
    GOOGLE = "GOOGLE",
    FACEBOOK = "FACEBOOK",
    APPLE = "APPLE",
  }
  export enum EType {
    TENANT_MASTER = "TENANT_MASTER", // root
    TENANT_USER = "TENANT_USER", // user con của tenant
  }
}
