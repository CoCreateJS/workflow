## [2.0.2](https://github.com/CoCreateJS/workflow/compare/v2.0.1...v2.0.2) (2026-12-10)


### Bug Fixes

* update CoCreate dependency ranges ([03d42c6](https://github.com/CoCreateJS/workflow/commit/03d42c68c0e2bd9551035dfa0bd2c8e9d5e703c2))

## [2.0.1](https://github.com/CoCreateJS/workflow/compare/v2.0.0...v2.0.1) (2026-12-10)


### Bug Fixes

* normalize nested workflow execution ([1ec9b48](https://github.com/CoCreateJS/workflow/commit/1ec9b488dda7766a7fb3764e3573b663e9521cb6))
* update dependencies and release automation ([d11477c](https://github.com/CoCreateJS/workflow/commit/d11477cad4c555da9b8d075e16faafd701cc30ab))

# [2.0.0](https://github.com/CoCreateJS/workflow/compare/v1.1.2...v2.0.0) (2026-12-04)


* feat!: use camelCase identity fields ([0b05a21](https://github.com/CoCreateJS/workflow/commit/0b05a2165b0fa3fb534f6557d40d35eab3dcce8a))


### Bug Fixes

* accumulate workflow errors without internal invocation flags ([bd9ed43](https://github.com/CoCreateJS/workflow/commit/bd9ed43d3a37eadf4e289c533ac4fa4df441cbce))
* align CRUD methods with DB namespace ([ae28598](https://github.com/CoCreateJS/workflow/commit/ae28598a39c0bea63df61f7bc900e7bc00af9819))
* align workflow payloads and server dispatch ([c81f58c](https://github.com/CoCreateJS/workflow/commit/c81f58c542038ed7afbf1c25ceff998d91c019f5))
* improve server workflow handling ([760cdaa](https://github.com/CoCreateJS/workflow/commit/760cdaa8888095f9fac05246730d21f62c1e4285))
* standardize execute database payloads ([8538f65](https://github.com/CoCreateJS/workflow/commit/8538f65a1a44890c28c8d5630ca53a4d37328015))
* **workflows:** strip primary routing field ([3b5ae58](https://github.com/CoCreateJS/workflow/commit/3b5ae589b8803aba1435499a74d7122b97bccb83))


### Features

* expose server context and workflow.execute ([838d400](https://github.com/CoCreateJS/workflow/commit/838d400d38b6914e734dfd761bb275a09da95b6c))
* rename workflows module to workflow ([ae30145](https://github.com/CoCreateJS/workflow/commit/ae301451dccfb828cfc67cb671a0c853ab36c43c))


### BREAKING CHANGES

* Replace organization_id and user_id contracts with organizationId and userId.

## [1.1.2](https://github.com/CoCreateJS/workflow/compare/v1.1.1...v1.1.2) (2026-11-07)


### Bug Fixes

* bump CoCreate dependency versions ([e1fa69b](https://github.com/CoCreateJS/workflow/commit/e1fa69b349ff3b9b2cd5bf5a37b8c5c9064f5d41))

## [1.1.1](https://github.com/CoCreateJS/workflow/compare/v1.1.0...v1.1.1) (2026-11-07)


### Bug Fixes

* complete unified socket package migration ([243660f](https://github.com/CoCreateJS/workflow/commit/243660f315f6408eaecd0e6ea7d44ddbd4b9688e))
* preserve top-level workflow response scope ([5a361e9](https://github.com/CoCreateJS/workflow/commit/5a361e97d373bb18a71fb92212ac69facaa9ec5a))
* route component responses through unified server send ([1b97055](https://github.com/CoCreateJS/workflow/commit/1b970553824ca17208306d6d44fd2525be77f57f))

# [1.1.0](https://github.com/CoCreateJS/workflow/compare/v1.0.0...v1.1.0) (2026-11-05)


### Bug Fixes

* upgrade CoCreate dependencies to v2 ([9e382c8](https://github.com/CoCreateJS/workflow/commit/9e382c8f99da177a768093216acb3b83ed324875))


### Features

* authorize workflow HTTP requests and support nested execution ([b4b70b3](https://github.com/CoCreateJS/workflow/commit/b4b70b380b13e9e5aec7d6204e58855bc6a09668))

# 1.0.0 (2026-11-02)


### chore

* record package identity migration as breaking ([669aa63](https://github.com/CoCreateJS/workflow/commit/669aa63342d2a0982a621b2d8943b92eecedb1d8))


### Features

* add client workflow response processing ([5bb7f66](https://github.com/CoCreateJS/workflow/commit/5bb7f665b25a9cfbc6e76fbe9740edbd3911bb3f))
* add file from URL workflow ([e77e43e](https://github.com/CoCreateJS/workflow/commit/e77e43e51fa86ddfbf4976635e5c6fb87baf5705))
* create CoCreate Workflow module ([7e9c9d1](https://github.com/CoCreateJS/workflow/commit/7e9c9d1851e4586b1db12c99b55f1fd139372e0e))


### BREAKING CHANGES

* Consumers must install @cocreate/workflow and use the CoCreateJS repository identity; previous package and repository identities are no longer supported.
