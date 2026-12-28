# Changelog

## [2.8.2](https://github.com/miran248/multica-workspace/compare/v2.8.1...v2.8.2) (2026-12-28)


### Bug Fixes

* **factory:** standardize cleaned decision entries and capture them, MIR-981 ([#299](https://github.com/miran248/multica-workspace/issues/299)) ([c8e72fe](https://github.com/miran248/multica-workspace/commit/c8e72fe9047b7b5c70c290a4824ab7c212b6df0a))

## [2.8.1](https://github.com/miran248/multica-workspace/compare/v2.8.0...v2.8.1) (2026-12-27)


### Bug Fixes

* **factory:** read agent instructions for sync convergence, MIR-978 ([#296](https://github.com/miran248/multica-workspace/issues/296)) ([35a0e8e](https://github.com/miran248/multica-workspace/commit/35a0e8ed47152da066219bbed4eed995f538e31c))


### Documentation

* **factory:** state ticket mention form for direct chat replies, MIR-979 ([#297](https://github.com/miran248/multica-workspace/issues/297)) ([69b19e1](https://github.com/miran248/multica-workspace/commit/69b19e163b0bee8cbee4395dc3ee9a8abd6938cc))

## [2.8.0](https://github.com/miran248/multica-workspace/compare/v2.7.0...v2.8.0) (2026-12-27)


### Features

* **factory:** handle shared in-place checkouts, MIR-976 ([#293](https://github.com/miran248/multica-workspace/issues/293)) ([e63c333](https://github.com/miran248/multica-workspace/commit/e63c333d18ca745f981697e1bf0fb046c7f0d85d))
* **factory:** make factory briefs checkout-mode agnostic, MIR-977 ([#295](https://github.com/miran248/multica-workspace/issues/295)) ([f726b81](https://github.com/miran248/multica-workspace/commit/f726b81fad47c337bdf5d56d42fd9ee992ab4dfc))
* **factory:** remove blocked round trip for native relation wakeups, MIR-974 ([2b859e3](https://github.com/miran248/multica-workspace/commit/2b859e3cd24e7555947ca9f7fa3ace0e55b0bb46))

## [2.7.0](https://github.com/miran248/multica-workspace/compare/v2.6.0...v2.7.0) (2026-12-26)


### Features

* **factory:** add audit-context skill for agent-facing text audit, MIR-964 ([#283](https://github.com/miran248/multica-workspace/issues/283)) ([6b63c9d](https://github.com/miran248/multica-workspace/commit/6b63c9da49c2470eb1fe02e9c9c0c3a258900a95))
* **factory:** add conflict pass and claim classes to audit-context, MIR-972 ([#291](https://github.com/miran248/multica-workspace/issues/291)) ([4531eae](https://github.com/miran248/multica-workspace/commit/4531eae1df2ff1f8c48ef3f2d294f4944d3978e6))
* **factory:** add project skill and rename epic to integration-parent, MIR-970 ([#287](https://github.com/miran248/multica-workspace/issues/287)) ([c149ab7](https://github.com/miran248/multica-workspace/commit/c149ab7fb2e8d1e8c6b5674c9bb706387c7bcbb5))
* **factory:** add rework skill for illegal states, duplication and reinvention, MIR-962 ([#281](https://github.com/miran248/multica-workspace/issues/281)) ([2f9c887](https://github.com/miran248/multica-workspace/commit/2f9c8872f8521521de4d9e45342b9581338dbdb0))
* **factory:** add rework-target skill and property-test guardrail, MIR-963 ([410eaa4](https://github.com/miran248/multica-workspace/commit/410eaa44eb2e3974a66f3a13d2ca92f3986f94fe))
* **factory:** freeze baseline and cut duplicate review runs, MIR-967 ([#286](https://github.com/miran248/multica-workspace/issues/286)) ([d4e1605](https://github.com/miran248/multica-workspace/commit/d4e1605ed384d512359e3f0ddc43ee8984cdb3cb))
* **factory:** use grilling for actor questions and per-turn idea replies, MIR-966 ([#289](https://github.com/miran248/multica-workspace/issues/289)) ([2bb61e1](https://github.com/miran248/multica-workspace/commit/2bb61e1994a60284ece2e41d3be8f88eb9bb6a3b))


### Bug Fixes

* **factory:** bind quality to rework-target and fix macOS ops temp-path test, MIR-968 ([#284](https://github.com/miran248/multica-workspace/issues/284)) ([e26e970](https://github.com/miran248/multica-workspace/commit/e26e970a8efea6c20dbef40c039b8c88947c4072))
* **factory:** delete the Factory sweep autopilot, MIR-969 ([#285](https://github.com/miran248/multica-workspace/issues/285)) ([150ab31](https://github.com/miran248/multica-workspace/commit/150ab311dbbdf7893329596d2b6055752e889000))
* **factory:** point specialist reports at the collector protocol, MIR-971 ([14aba77](https://github.com/miran248/multica-workspace/commit/14aba7728e09946f235c9f810cda5847dec659d5))
* **factory:** skip in-flight and blocked tickets in sweep, MIR-959 ([#278](https://github.com/miran248/multica-workspace/issues/278)) ([6e84cab](https://github.com/miran248/multica-workspace/commit/6e84cabd6d358197a48b0d3496233007b003983a))


### Documentation

* **factory:** align factory prose with plain-language standard, MIR-961 ([0de8268](https://github.com/miran248/multica-workspace/commit/0de8268641d9eafddfce96c6c6f874fabbf56413))


### Tests

* **factory:** enforce agent-facing claims with checks, MIR-965 ([35aa20d](https://github.com/miran248/multica-workspace/commit/35aa20d222661a6c4392339dccb3fe86e87e6833))

## [2.6.0](https://github.com/miran248/multica-workspace/compare/v2.5.0...v2.6.0) (2026-12-22)


### Features

* **factory:** add prompt-only idea skill, MIR-958 ([#275](https://github.com/miran248/multica-workspace/issues/275)) ([d242953](https://github.com/miran248/multica-workspace/commit/d242953c16ac4c96bfea97e5ddd3c79f7b4be90a))
* **factory:** add read-only quality specialist for named quality bars, MIR-957 ([#272](https://github.com/miran248/multica-workspace/issues/272)) ([7d489e8](https://github.com/miran248/multica-workspace/commit/7d489e868f20f999afe2a301f27b8de8bae90a39))
* **factory:** add thin integration parents and epic skill, MIR-953 ([91b2124](https://github.com/miran248/multica-workspace/commit/91b2124ff4e650a031fda6977031bdd184c9d85d))
* **factory:** codify guardrails and exact-head check evidence, MIR-956 ([#274](https://github.com/miran248/multica-workspace/issues/274)) ([08a8d67](https://github.com/miran248/multica-workspace/commit/08a8d67d4dbc2a6082e0aa2d4bf77001a657ee74))
* **factory:** make agent merge the default and verification the trust gate, MIR-955 ([#273](https://github.com/miran248/multica-workspace/issues/273)) ([f67cf6d](https://github.com/miran248/multica-workspace/commit/f67cf6d3516e0d3b005b8144a87b62bd273d5c36))
* **factory:** watch every open linked PR persistently, MIR-954 ([#277](https://github.com/miran248/multica-workspace/issues/277)) ([9225ee9](https://github.com/miran248/multica-workspace/commit/9225ee9dd4ae560a034b9358ebc9337ae0341d61))


### Code Refactoring

* **factory:** replace numeric step budgets with actor-judged non-convergence, MIR-952 ([#270](https://github.com/miran248/multica-workspace/issues/270)) ([b1e2923](https://github.com/miran248/multica-workspace/commit/b1e29234e8c459d2ddb98c39bea5cfd593e92530))

## [2.5.0](https://github.com/miran248/multica-workspace/compare/v2.4.0...v2.5.0) (2026-12-19)


### Features

* **factory:** route outcomes and reconcile wakeups deterministically, MIR-951 ([#268](https://github.com/miran248/multica-workspace/issues/268)) ([d7a3adf](https://github.com/miran248/multica-workspace/commit/d7a3adf74243a1a9bd9a99eb10aa9f04b69d587b))

## [2.4.0](https://github.com/miran248/multica-workspace/compare/v2.3.1...v2.4.0) (2026-12-19)


### Features

* **factory:** enforce commit PR titles and factory-owned ticket closure, MIR-949 ([#265](https://github.com/miran248/multica-workspace/issues/265)) ([0c3ee29](https://github.com/miran248/multica-workspace/commit/0c3ee29b7587e704613cce8b567c18af4fe1edb7))


### Bug Fixes

* **factory:** wake merge on human-gate PR merge and fix squash head check, MIR-950 ([#267](https://github.com/miran248/multica-workspace/issues/267)) ([b41e739](https://github.com/miran248/multica-workspace/commit/b41e73951c2308a2e2ae223b040ab73fdef3a976))

## [2.3.1](https://github.com/miran248/multica-workspace/compare/v2.3.0...v2.3.1) (2026-12-18)


### Bug Fixes

* **factory:** keep guard and retry file inputs inside workdir (MIR-946) ([#263](https://github.com/miran248/multica-workspace/issues/263)) ([6af0fa2](https://github.com/miran248/multica-workspace/commit/6af0fa2c6a57182d9a14c5cf9de7bbaf08e1db00))

## [2.3.0](https://github.com/miran248/multica-workspace/compare/v2.2.0...v2.3.0) (2026-12-18)


### Features

* **factory:** arm failure guard at capture and add common recipes (MIR-944) ([#262](https://github.com/miran248/multica-workspace/issues/262)) ([39aa007](https://github.com/miran248/multica-workspace/commit/39aa007eab0cebd2a76ed87b11083482a499e958))
* **factory:** keep human_reply flow and scope out question cards (MIR-941) ([#260](https://github.com/miran248/multica-workspace/issues/260)) ([d9b7a93](https://github.com/miran248/multica-workspace/commit/d9b7a9365cc196146887bb25707a2348a4c6e383))


### Documentation

* **factory:** use compact field-projected issue lookup (MIR-942) ([#259](https://github.com/miran248/multica-workspace/issues/259)) ([53de1c6](https://github.com/miran248/multica-workspace/commit/53de1c6974bc58a0880a5fa151b4eb26625fb560))

## [2.2.0](https://github.com/miran248/multica-workspace/compare/v2.1.0...v2.2.0) (2026-12-18)


### Features

* **factory:** add human-run multi-workspace MCP assignment recipe (MIR-935) ([#254](https://github.com/miran248/multica-workspace/issues/254)) ([dbf6678](https://github.com/miran248/multica-workspace/commit/dbf6678369cc8b45e575699d0317844645367b36))
* **factory:** consolidate stale repository knowledge under the Change factory contract (MIR-937) ([#256](https://github.com/miran248/multica-workspace/issues/256)) ([8404d7c](https://github.com/miran248/multica-workspace/commit/8404d7c181ac2322e635d9e395fb29418e8e6619))
* **factory:** generalize per-column and per-status factory rules (MIR-939) ([#258](https://github.com/miran248/multica-workspace/issues/258)) ([385cb05](https://github.com/miran248/multica-workspace/commit/385cb05acd204f8c88f5efcbe950f56a36f31c11))
* **factory:** make active tickets adaptable with live plan fields (MIR-938) ([#257](https://github.com/miran248/multica-workspace/issues/257)) ([f65810e](https://github.com/miran248/multica-workspace/commit/f65810e3a7c781e173815f9353bd7e8ce131bb2c))

## [2.1.0](https://github.com/miran248/multica-workspace/compare/v2.0.3...v2.1.0) (2026-12-17)


### Features

* **factory:** wire CodeGraph discovery and catalog consistency (MIR-934) ([#253](https://github.com/miran248/multica-workspace/issues/253)) ([06b9940](https://github.com/miran248/multica-workspace/commit/06b994001cd08a59d1437da628eb89f0b07cabd6))


### Bug Fixes

* **sync:** leave autopilot status owned by the workspace (MIR-932) ([#251](https://github.com/miran248/multica-workspace/issues/251)) ([a84983a](https://github.com/miran248/multica-workspace/commit/a84983ae80ee6cdfa3b80dcdb2bbff43a0092ca6))

## [2.0.3](https://github.com/miran248/multica-workspace/compare/v2.0.2...v2.0.3) (2026-12-17)


### Bug Fixes

* **sync:** converge non-dev workspaces and clean legacy assets (MIR-931) ([#249](https://github.com/miran248/multica-workspace/issues/249)) ([f9d951e](https://github.com/miran248/multica-workspace/commit/f9d951e73a4e8fe7cd25dd25d5649562dbdfaf85))

## [2.0.2](https://github.com/miran248/multica-workspace/compare/v2.0.1...v2.0.2) (2026-12-17)


### Bug Fixes

* **sync:** clear actor skills with an explicit empty --skill-ids ([#247](https://github.com/miran248/multica-workspace/issues/247)) ([e11ad98](https://github.com/miran248/multica-workspace/commit/e11ad982ac07521a766fb3efd2c989cbb122f530))

## [2.0.1](https://github.com/miran248/multica-workspace/compare/v2.0.0...v2.0.1) (2026-12-17)


### Miscellaneous Chores

* **factory:** move release metadata under .github; rebalance briefs, skills and host/rollout actors ([#245](https://github.com/miran248/multica-workspace/issues/245)) ([146096f](https://github.com/miran248/multica-workspace/commit/146096feadc4871df66a4aa4e6d17cb2aa64bbc3))

## [2.0.0](https://github.com/miran248/multica-workspace/compare/v1.0.0...v2.0.0) (2026-12-17)


### ⚠ BREAKING CHANGES

* **factory:** the Change factory replaces the catalogue Factory; `general` becomes the chat seat with the catalogue's general skills rebound, and DeepSeek thinking levels are low|high|max with no `medium`.

### Features

* **factory:** add the one-ticket Change factory and its sync script ([#236](https://github.com/miran248/multica-workspace/issues/236)) ([46e4714](https://github.com/miran248/multica-workspace/commit/46e471414e6c0f979d2d9ee23266ab02aff40e4a))
* **factory:** automate mechanical transitions, column styling and agent concurrency ([#243](https://github.com/miran248/multica-workspace/issues/243)) ([39a9ba7](https://github.com/miran248/multica-workspace/commit/39a9ba739e52e2c8575c1c9727e085258409a288))
* **factory:** release the route table and the seven positions, MIR-586 ([#136](https://github.com/miran248/multica-workspace/issues/136)) ([0510410](https://github.com/miran248/multica-workspace/commit/051041025c4a55be805c9b432e1bfcdf90f33409))
* **property:** release the property bootstrap runbook and recipe, MIR-828 ([#232](https://github.com/miran248/multica-workspace/issues/232)) ([8a8c856](https://github.com/miran248/multica-workspace/commit/8a8c856df33fea86b71d0c7cc967e663cc843c14))
* **routing:** release the routing contract, MIR-843 ([#230](https://github.com/miran248/multica-workspace/issues/230)) ([856e720](https://github.com/miran248/multica-workspace/commit/856e720d6c7e4634b72931d0dff292049f48417e))


### Bug Fixes

* **factory:** let the agent route a recorded human decision ([#242](https://github.com/miran248/multica-workspace/issues/242)) ([d04e109](https://github.com/miran248/multica-workspace/commit/d04e109c90df4a9a7bc3eed0179ee06005a0e685))
* **factory:** never retry owner-only permission on agent update ([#237](https://github.com/miran248/multica-workspace/issues/237)) ([0c3bf41](https://github.com/miran248/multica-workspace/commit/0c3bf411af096e3462937ddfee5d5cd21a3c03a1))
* **factory:** route a conflicted PR back to implement ([#241](https://github.com/miran248/multica-workspace/issues/241)) ([daefd7c](https://github.com/miran248/multica-workspace/commit/daefd7cb2bd8ed8310b4ba3f44a4d38983983c61))
* **factory:** wake invoker from specialist reply, link child tickets, declare paused daily sync ([#238](https://github.com/miran248/multica-workspace/issues/238)) ([b0e2388](https://github.com/miran248/multica-workspace/commit/b0e238887003a1b1cb5655aeeb3c703d32989b57))
* **route:** post the record under a declared parent before any position write, MIR-598 ([#140](https://github.com/miran248/multica-workspace/issues/140)) ([97f081e](https://github.com/miran248/multica-workspace/commit/97f081e1312165a2d4e3d3e7209825961d3ce626))
* **route:** write a none seat's role as a bare --unassign, MIR-597 ([#139](https://github.com/miran248/multica-workspace/issues/139)) ([02bd36e](https://github.com/miran248/multica-workspace/commit/02bd36ed626e7838ac9f692c967fe2379c7975ba))
* **sync:** read a select property's options from config.options, MIR-596 ([#138](https://github.com/miran248/multica-workspace/issues/138)) ([bb6741c](https://github.com/miran248/multica-workspace/commit/bb6741c6c21442a9ef958597f3a633dcf7f61026))


### Documentation

* **apply:** name the owner as the actor a property write needs, MIR-593 ([#143](https://github.com/miran248/multica-workspace/issues/143)) ([6cbd499](https://github.com/miran248/multica-workspace/commit/6cbd4998373bdb2f188a774e4e447264a9ea66c3))
* **factory:** document the until-issue wakeup for non-child blockers ([#240](https://github.com/miran248/multica-workspace/issues/240)) ([5733852](https://github.com/miran248/multica-workspace/commit/573385221f2837bbb6439f4baf0d3996af8d9779))
* **readme:** name the seven positions and the route table, MIR-592 ([#142](https://github.com/miran248/multica-workspace/issues/142)) ([c2316ae](https://github.com/miran248/multica-workspace/commit/c2316aece79edf31aa50df54d50383ddcd437390))


### Miscellaneous Chores

* **factory:** delete the retired old catalogue; add README guide, justfile and migration runbook ([#244](https://github.com/miran248/multica-workspace/issues/244)) ([ab4e28e](https://github.com/miran248/multica-workspace/commit/ab4e28e0ba92775430293b243e53826d1a00b685))
* **release:** align the Factory with Multica 0.15.1, MIR-776 ([#211](https://github.com/miran248/multica-workspace/issues/211)) ([c3931b4](https://github.com/miran248/multica-workspace/commit/c3931b4af2a30d728c5ec384ea855b4dec16fb84))
* **release:** release one declared set, MIR-724 ([#197](https://github.com/miran248/multica-workspace/issues/197)) ([edacc0d](https://github.com/miran248/multica-workspace/commit/edacc0dbc0badf98fc423db4b8b2844b22c2bc36))
* **release:** release the container, the method and the gate, MIR-633 ([#164](https://github.com/miran248/multica-workspace/issues/164)) ([63ad241](https://github.com/miran248/multica-workspace/commit/63ad241d3c02fed2fa7cc5a2c4206b8435863fdc))
* **release:** release the declared agent message surfaces, MIR-835 ([#224](https://github.com/miran248/multica-workspace/issues/224)) ([886da6e](https://github.com/miran248/multica-workspace/commit/886da6ecfc0102f70d49b8d19e0524ca7322cee4))
* **release:** release the deterministic row, MIR-646 ([#171](https://github.com/miran248/multica-workspace/issues/171)) ([a659a1e](https://github.com/miran248/multica-workspace/commit/a659a1e3f34e4e799ed5f0b78359c651c98aa0ec))
* **release:** release the iteration unit, MIR-614 ([#154](https://github.com/miran248/multica-workspace/issues/154)) ([432b149](https://github.com/miran248/multica-workspace/commit/432b14915fe48e970c0bb247fedca584fd53d55c))
* **release:** release the park release at the live condition shape, MIR-759 ([#204](https://github.com/miran248/multica-workspace/issues/204)) ([357fe1e](https://github.com/miran248/multica-workspace/commit/357fe1efadc8323f982890437c128b9c2e3917ed))
* **release:** release the preconfigured Git identity rule in the shared instructions, MIR-869 ([#235](https://github.com/miran248/multica-workspace/issues/235)) ([894315c](https://github.com/miran248/multica-workspace/commit/894315c098c4ae9855e4ea080b7b9a92302a16e6))
* **release:** release the reachable-ticket catalogue, MIR-605 ([#148](https://github.com/miran248/multica-workspace/issues/148)) ([524c8b9](https://github.com/miran248/multica-workspace/commit/524c8b9a5be780721976a91fae17491a9ddf5b04))
* **release:** release the wake write and the healed record, MIR-747 ([#201](https://github.com/miran248/multica-workspace/issues/201)) ([b698c7f](https://github.com/miran248/multica-workspace/commit/b698c7f4e3ba9174aa40fbfd73eec6f37289238b))
* **release:** the close names the stage it moved, MIR-697 ([#181](https://github.com/miran248/multica-workspace/issues/181)) ([ab1e4d2](https://github.com/miran248/multica-workspace/commit/ab1e4d2e26361cb2b7111ddd07cf252d73ba83d4))
* **release:** the close the runtime delivers, MIR-667 ([#177](https://github.com/miran248/multica-workspace/issues/177)) ([15e6a00](https://github.com/miran248/multica-workspace/commit/15e6a001c142afc0a8e702369fff53a8940d07b3))
* **release:** verify the candidate before the release merges, MIR-807 ([#216](https://github.com/miran248/multica-workspace/issues/216)) ([161acbb](https://github.com/miran248/multica-workspace/commit/161acbbb3b04fb546c4841566d6466f1d9976af5))

## 1.0.0 (2026-12-10)


### Features

* **catalog:** drop every brevity cap, MIR-424 ([#95](https://github.com/miran248/multica-workspace/issues/95)) ([38abafa](https://github.com/miran248/multica-workspace/commit/38abafa8ad98522bffd5f5686609f680b55c3465))
* **catalog:** import the anonymous multica-workspace catalog ([a96ac9a](https://github.com/miran248/multica-workspace/commit/a96ac9af0da76585d22e7134da1c0bfdbd3e3c23))
* **catalog:** let a role pin its provider, MIR-366 ([#89](https://github.com/miran248/multica-workspace/issues/89)) ([a7eb664](https://github.com/miran248/multica-workspace/commit/a7eb66429d143b4f6228d9201c06285187cd98c8))
* **catalog:** link issue references to the workspace, MIR-170 ([#55](https://github.com/miran248/multica-workspace/issues/55)) ([f865023](https://github.com/miran248/multica-workspace/commit/f86502342bc7fef642c2b047a23aa0f98577312e))
* **catalog:** make the runtime selector provider-agnostic, MIR-275 ([#69](https://github.com/miran248/multica-workspace/issues/69)) ([ea639aa](https://github.com/miran248/multica-workspace/commit/ea639aad223f43c6d1d068438788385a2cbe2295))
* **catalog:** plan host steps to the one unsandboxed seat, MIR-434 ([#99](https://github.com/miran248/multica-workspace/issues/99)) ([7bb19ca](https://github.com/miran248/multica-workspace/commit/7bb19ca88f2c8da3921034f5b8410f598cab0d9c))
* **catalog:** release the deploy chain reference, MIR-349 ([#88](https://github.com/miran248/multica-workspace/issues/88)) ([f88a7fb](https://github.com/miran248/multica-workspace/commit/f88a7fbc32a4836496bf8a54817ff7c8d78ca8a7))
* **catalog:** release the loop epic to main, MIR-430 ([#100](https://github.com/miran248/multica-workspace/issues/100)) ([a7c882c](https://github.com/miran248/multica-workspace/commit/a7c882c13f5102fefa49c95c011fc8e1339e9cf6))
* **factory:** close the creation contract and handoff gate, MIR-268 ([#68](https://github.com/miran248/multica-workspace/issues/68)) ([00e1398](https://github.com/miran248/multica-workspace/commit/00e1398803a297ec379ca6da813ebfb5570efcd5))
* **factory:** deliver one integration branch per spec, MIR-167 ([#52](https://github.com/miran248/multica-workspace/issues/52)) ([3598b3d](https://github.com/miran248/multica-workspace/commit/3598b3d81210bfc1e4aae4276912a37c92d01d06))
* **factory:** freeze the slice and link one PR per ticket, MIR-292 ([#73](https://github.com/miran248/multica-workspace/issues/73)) ([074cd90](https://github.com/miran248/multica-workspace/commit/074cd90772675ffca890ca6628be545c048b72e9))
* **factory:** publish the repository beside the base, MIR-367 ([#92](https://github.com/miran248/multica-workspace/issues/92)) ([5992946](https://github.com/miran248/multica-workspace/commit/59929469b2834b2318fc7cea7120dea007161579))
* **factory:** publish the whole slice in the spec run ([#39](https://github.com/miran248/multica-workspace/issues/39)) ([110cbd9](https://github.com/miran248/multica-workspace/commit/110cbd9961692befaab18ed4628e78c8463174c8))
* **factory:** release native carriers and one copy per rule, MIR-234 ([#63](https://github.com/miran248/multica-workspace/issues/63)) ([34443ea](https://github.com/miran248/multica-workspace/commit/34443ea27698ad2c4c6d6d2d1bb26faf978a001a))
* **factory:** release the host lane and the agent columns to main, MIR-544 ([#127](https://github.com/miran248/multica-workspace/issues/127)) ([c8d0824](https://github.com/miran248/multica-workspace/commit/c8d08246cd36949da4ff2765e8e200c48cd35581))
* **factory:** release the native-dependencies slice, MIR-326 ([#85](https://github.com/miran248/multica-workspace/issues/85)) ([9dd24cd](https://github.com/miran248/multica-workspace/commit/9dd24cd4dfccf9ebfc9c3c3f92685025b4cc2f1c))
* **factory:** release the platform-realignment slice, MIR-307 ([b66e9d7](https://github.com/miran248/multica-workspace/commit/b66e9d749170649c5dba0bcff9ffb0086cd7ee02))
* **labels:** declare the five wayfinder labels ([#6](https://github.com/miran248/multica-workspace/issues/6)) ([404ce75](https://github.com/miran248/multica-workspace/commit/404ce75d20c4df96bd31f1f9242157699ddb43c5))
* **platform:** promote the 0.14.3 floor and the leaner contract to main, MIR-521 ([#116](https://github.com/miran248/multica-workspace/issues/116)) ([48e5f91](https://github.com/miran248/multica-workspace/commit/48e5f9187ee2e50e84c78bdfa2cc797a53644134))
* **skills:** restore codebase-design and guard skill references ([#4](https://github.com/miran248/multica-workspace/issues/4)) ([051756e](https://github.com/miran248/multica-workspace/commit/051756ed414f9fa287960c2acdee216151e8b7fc))
* **workflow:** add a spec progress and review lane ([#17](https://github.com/miran248/multica-workspace/issues/17)) ([4ed9019](https://github.com/miran248/multica-workspace/commit/4ed90197b4da11a60ebbebbe8a4076b5e4bf2370))
* **workflow:** approve the spec by merge and review human work in its own column ([#23](https://github.com/miran248/multica-workspace/issues/23)) ([27b2ace](https://github.com/miran248/multica-workspace/commit/27b2ace0067a468e11a89ac63b7bed78038d40a2))
* **workflow:** route human work and declare status presentation ([#18](https://github.com/miran248/multica-workspace/issues/18)) ([7eb4374](https://github.com/miran248/multica-workspace/commit/7eb437459da0828e5ae5f301e140c5c5bbefa87e))


### Bug Fixes

* **catalog:** keep every seat on flash ([#94](https://github.com/miran248/multica-workspace/issues/94)) ([c9aa5d8](https://github.com/miran248/multica-workspace/commit/c9aa5d88ffa9827009b3d532d8986b6e49ff1ba8))
* **catalog:** pin the model id per role ([#93](https://github.com/miran248/multica-workspace/issues/93)) ([2cbad18](https://github.com/miran248/multica-workspace/commit/2cbad1818f6907d274d918129fcafe957581a79e))
* **factory:** drop the handler-less epic instruction, MIR-234 ([#64](https://github.com/miran248/multica-workspace/issues/64)) ([8c71a62](https://github.com/miran248/multica-workspace/commit/8c71a62c9c92f905bb0ac5ca9957a99299a5c6d0))
* **factory:** post the handoff before the move and keep auto-merge off ([#38](https://github.com/miran248/multica-workspace/issues/38)) ([56e221e](https://github.com/miran248/multica-workspace/commit/56e221eb02cda51fd59524002b70cb0f0a54fe11))
* **factory:** run the repository's own check at release, MIR-293 ([#72](https://github.com/miran248/multica-workspace/issues/72)) ([d2efd4d](https://github.com/miran248/multica-workspace/commit/d2efd4d43afdd0b13c9c57ea0a722868ae170a22))
* **scripts:** delete skills without the JSON flag and confirm ([#2](https://github.com/miran248/multica-workspace/issues/2)) ([53ad0b0](https://github.com/miran248/multica-workspace/commit/53ad0b0fab5957bc17daf2cde022e9ad9c8cd6eb))
* **skills:** stop gating skill invocation in the catalog ([#13](https://github.com/miran248/multica-workspace/issues/13)) ([ee0fa8b](https://github.com/miran248/multica-workspace/commit/ee0fa8b521fa6735c7e1af91914307ad3498d260))


### Documentation

* add the knowledge layer and drop just from CI ([#12](https://github.com/miran248/multica-workspace/issues/12)) ([aa6cfd6](https://github.com/miran248/multica-workspace/commit/aa6cfd6370a753ce54c70a25e832c1909f7d2bbf))
* **adr:** note the per-role harness in ADR 0030, MIR-365 ([#91](https://github.com/miran248/multica-workspace/issues/91)) ([434d3fe](https://github.com/miran248/multica-workspace/commit/434d3fe97ee94f2bb493ff01ee5a0c8d0c5af3d3))
* **browser:** record the sandbox headless-browser recipe ([#47](https://github.com/miran248/multica-workspace/issues/47)) ([4ff1de2](https://github.com/miran248/multica-workspace/commit/4ff1de2f14aa5640469364085cd0e54629d364cd))
* **catalog:** record the Pi cutover in the catalog prose, MIR-364 ([#90](https://github.com/miran248/multica-workspace/issues/90)) ([fc78c00](https://github.com/miran248/multica-workspace/commit/fc78c00192479501134172affaec599d7d326286))
* **catalog:** release the corrected loop charter to main, MIR-451 ([#103](https://github.com/miran248/multica-workspace/issues/103)) ([c422686](https://github.com/miran248/multica-workspace/commit/c422686b3b35cd5ac3b994e781f770930efdaa36))
* **factory:** put the ticket key after a comma in the commit subject ([#32](https://github.com/miran248/multica-workspace/issues/32)) ([3eb26c9](https://github.com/miran248/multica-workspace/commit/3eb26c99da50f75733e1426671c5976dbeb12629))
* **general:** release the credential read's two lines to main, MIR-529 ([#119](https://github.com/miran248/multica-workspace/issues/119)) ([d16547c](https://github.com/miran248/multica-workspace/commit/d16547ce84484df3d34f243f24a73ac0c1280e30))
* **handoff:** fix the handoff and caps-table pointers ([#53](https://github.com/miran248/multica-workspace/issues/53)) ([7e5827c](https://github.com/miran248/multica-workspace/commit/7e5827cae222daf6b9bb2e575db6931615afc931))
* **release:** release the goal and the verification lane to main, MIR-502 ([#111](https://github.com/miran248/multica-workspace/issues/111)) ([617c3d0](https://github.com/miran248/multica-workspace/commit/617c3d0791caec8f4ca6c28014f680153272194d))
* **release:** release the up-to-date head on main slice, MIR-463 ([#107](https://github.com/miran248/multica-workspace/issues/107)) ([418c10a](https://github.com/miran248/multica-workspace/commit/418c10af3029dffbbb264edd8cbcc402d9dd6b1c))
* remove retired-catalog transition steps ([#1](https://github.com/miran248/multica-workspace/issues/1)) ([cf29cb6](https://github.com/miran248/multica-workspace/commit/cf29cb6df81fa7619fc3ef4709fa8172b0d617ce))
* **roles:** make the 90m check planner's only delivery guard ([a6f2fff](https://github.com/miran248/multica-workspace/commit/a6f2fff6469f5e38dfb85410046c0ec19b4ff35f))
* **roles:** make the 90m check planner's only delivery guard ([b8d3b58](https://github.com/miran248/multica-workspace/commit/b8d3b58315a9ae5b506be2efd83563cb88d0d262))
* **skills:** stage serial tickets apart and park later stages in backlog ([4c86c74](https://github.com/miran248/multica-workspace/commit/4c86c74ceb350599c8bcdb743db5c83ec03442ae))
* **skills:** stage serial tickets apart and park later stages in backlog ([b94d6b8](https://github.com/miran248/multica-workspace/commit/b94d6b89b0c16cf05027b3a074af52d646fa6e6c))
* **spec:** propose the catalog rollout ([#10](https://github.com/miran248/multica-workspace/issues/10)) ([18fe566](https://github.com/miran248/multica-workspace/commit/18fe566046bc18d3e8252a34904d2b5123ef5d26))
* **spec:** propose the catalog skill cleanup ([#8](https://github.com/miran248/multica-workspace/issues/8)) ([93d0f81](https://github.com/miran248/multica-workspace/commit/93d0f81fa872bf0405284e388f4deceda8e60573))
* **spec:** propose the Planner skill dedupe ([#5](https://github.com/miran248/multica-workspace/issues/5)) ([8cb7081](https://github.com/miran248/multica-workspace/commit/8cb70813d0fcc5baf2c0d406cddc13fc6f437e5e))
* **spec:** record issue references as workspace links, MIR-172 ([#54](https://github.com/miran248/multica-workspace/issues/54)) ([c4cff6f](https://github.com/miran248/multica-workspace/commit/c4cff6f3243bbaeb7e098fb2fc9638fa9bfd0448))


### Code Refactoring

* **roles:** point Planner and Reviewer at their skills ([#14](https://github.com/miran248/multica-workspace/issues/14)) ([bbf72ba](https://github.com/miran248/multica-workspace/commit/bbf72ba8be7c7d0e55799302796e8b8ceb40babf))
* **scripts:** remove unused exports ([#3](https://github.com/miran248/multica-workspace/issues/3)) ([d5dd583](https://github.com/miran248/multica-workspace/commit/d5dd583d5c5eb7fa7fd4660dd907ccd2f076444a))
* **skills:** retire Planner's duplicate skills and align survivors ([#7](https://github.com/miran248/multica-workspace/issues/7)) ([a802d4b](https://github.com/miran248/multica-workspace/commit/a802d4b2e048b878cfc4d63a3a6db8724dcd7d52))
* **skills:** retire the last three local contracts ([#9](https://github.com/miran248/multica-workspace/issues/9)) ([19d51b5](https://github.com/miran248/multica-workspace/commit/19d51b5731dafb4ebad9590ad31daeacb665d17e))


### Tests

* **anonymity:** remove the identity scanner, MIR-566 ([#128](https://github.com/miran248/multica-workspace/issues/128)) ([55e07ad](https://github.com/miran248/multica-workspace/commit/55e07adc81fe427ee2d5303f7d00a5aa56fc86a7))
* **catalog:** pin the cold start to its creation run's end, MIR-452 ([#104](https://github.com/miran248/multica-workspace/issues/104)) ([9b591fa](https://github.com/miran248/multica-workspace/commit/9b591fa31f4b321e442037bf190b0cdb88e6fda2))


### Continuous Integration

* run validate and test on every push and pull request ([#11](https://github.com/miran248/multica-workspace/issues/11)) ([0f1bdd4](https://github.com/miran248/multica-workspace/commit/0f1bdd4fd4ee7eab9233390a0a0ef2e2aac68f54))
* **workflows:** delete validate, MIR-567 ([#129](https://github.com/miran248/multica-workspace/issues/129)) ([6feb0c9](https://github.com/miran248/multica-workspace/commit/6feb0c91b03bf1b3329f205ff59f079609001dd1))


### Miscellaneous Chores

* **release:** list every commit type in the changelog, MIR-571 ([#130](https://github.com/miran248/multica-workspace/issues/130)) ([70f4973](https://github.com/miran248/multica-workspace/commit/70f4973993dd2fb28b6846c8e7cb5ffa51a68f9a))
