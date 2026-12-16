import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../features/profile/profile_screen.dart';
import '../features/support/support_screen.dart';
import '../features/wallet/wallet_view.dart';
import 'captain_locale.dart';
import 'module_screen.dart';

const _tileSize = 64.0;
const _tileRadius = BorderRadius.all(Radius.circular(21));

Duration _transitionDuration(BuildContext context) =>
    MediaQuery.disableAnimationsOf(context)
    ? Duration.zero
    : const Duration(milliseconds: 220);

enum CaptainTab {
  wallet('wallet', 'Wallet'),
  orders('order_request', 'Orders'),
  home('dashboard', 'Home'),
  support('support', 'Support'),
  profile('profile', 'Profile');

  const CaptainTab(this.module, this.label);

  final String module;
  final String label;
}

class CaptainTabs extends StatefulWidget {
  const CaptainTabs({super.key, required this.initialTab});

  final CaptainTab initialTab;

  @override
  State<CaptainTabs> createState() => _CaptainTabsState();
}

class _CaptainTabsState extends State<CaptainTabs> {
  static const _barHeight = 80.0;
  static const _bottomGap = 12.0;
  late CaptainTab _selected = widget.initialTab;
  final _profileKey = GlobalKey<ProfileScreenState>();

  Future<void> _select(CaptainTab tab) async {
    if (_selected == tab) return;
    if (_selected == CaptainTab.profile &&
        await _profileKey.currentState?.allowLeaving() == false) {
      return;
    }
    if (mounted) setState(() => _selected = tab);
  }

  @override
  void didUpdateWidget(covariant CaptainTabs oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialTab != widget.initialTab) {
      _selected = widget.initialTab;
    }
  }

  @override
  Widget build(BuildContext context) {
    final safeArea = MediaQuery.viewPaddingOf(context);
    final showBar = MediaQuery.viewInsetsOf(context).bottom == 0;
    final bottom = safeArea.bottom + _bottomGap;
    final clearance = showBar ? bottom + _barHeight + _bottomGap : 0.0;

    return Scaffold(
      backgroundColor: Colors.transparent,
      extendBody: true,
      body: TweenAnimationBuilder<double>(
        key: ValueKey(('tab-content', _selected)),
        tween: Tween(begin: .8, end: 1),
        duration: _transitionDuration(context),
        curve: Curves.easeOut,
        builder: (context, opacity, child) =>
            Opacity(opacity: opacity, child: child),
        child: RepaintBoundary(child: _screen(clearance)),
      ),
      bottomNavigationBar: showBar
          ? Padding(
              padding: EdgeInsets.fromLTRB(
                safeArea.left + 8,
                0,
                safeArea.right + 8,
                bottom,
              ),
              child: Center(
                heightFactor: 1,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 440),
                  child: DecoratedBox(
                    decoration: const BoxDecoration(
                      borderRadius: BorderRadius.all(Radius.circular(36)),
                      boxShadow: [
                        BoxShadow(
                          color: Color(0x290C2944),
                          blurRadius: 18,
                          spreadRadius: -2,
                          offset: Offset(0, 5),
                        ),
                      ],
                    ),
                    child: Material(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(36),
                      clipBehavior: Clip.antiAlias,
                      child: SizedBox(
                        height: _barHeight,
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 6),
                          child: RepaintBoundary(child: _tabRow()),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            )
          : null,
    );
  }

  Widget _tabRow() {
    return LayoutBuilder(
      builder: (context, constraints) {
        final slotWidth = constraints.maxWidth / CaptainTab.values.length;
        return TweenAnimationBuilder<double>(
          tween: Tween(end: _selected.index.toDouble()),
          duration: _transitionDuration(context),
          curve: Curves.easeOutCubic,
          builder: (context, position, highlight) => Stack(
            fit: StackFit.expand,
            children: [
              IgnorePointer(
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: FractionalTranslation(
                    translation: Offset(position, 0),
                    child: highlight,
                  ),
                ),
              ),
              Row(
                textDirection: TextDirection.ltr,
                children: [
                  for (final tab in CaptainTab.values)
                    Expanded(
                      child: _TabItem(
                        key: ValueKey(tab),
                        tab: tab,
                        selected: tab == _selected,
                        progress: (1 - (position - tab.index).abs()).clamp(
                          0.0,
                          1.0,
                        ),
                        onTap: () => _select(tab),
                      ),
                    ),
                ],
              ),
            ],
          ),
          child: SizedBox(
            width: slotWidth,
            child: Stack(
              alignment: Alignment.center,
              children: [
                SizedBox(
                  key: const ValueKey('active-tab-background'),
                  width: math.min(_tileSize, slotWidth),
                  height: _tileSize,
                  child: const DecoratedBox(
                    decoration: BoxDecoration(
                      color: Color(0xFF05A5C9),
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [Color(0xFF05A5C9), Color(0xFF00869C)],
                      ),
                      borderRadius: _tileRadius,
                    ),
                  ),
                ),
                const Positioned(
                  bottom: 3,
                  child: SizedBox(
                    width: 17,
                    height: 2,
                    child: DecoratedBox(
                      decoration: ShapeDecoration(
                        color: Color(0xFF00869C),
                        shape: StadiumBorder(),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _screen(double clearance) {
    if (_selected == CaptainTab.wallet) {
      return WalletView(bottomClearance: clearance);
    }
    if (_selected == CaptainTab.support) {
      return SupportScreen(bottomClearance: clearance);
    }
    if (_selected == CaptainTab.profile) {
      return ProfileScreen(key: _profileKey, bottomClearance: clearance);
    }
    return ModuleScreen(
      key: ValueKey(_selected.module),
      id: _selected.module,
      bottomClearance: clearance,
    );
  }
}

class _TabItem extends StatelessWidget {
  const _TabItem({
    super.key,
    required this.tab,
    required this.selected,
    required this.progress,
    required this.onTap,
  });

  static const _inactive = Color(0xFF595959);

  final CaptainTab tab;
  final bool selected;
  final double progress;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final label = context.tr(tab.label);
    return Semantics(
      button: true,
      selected: selected,
      label: label,
      child: LayoutBuilder(
        builder: (context, constraints) {
          final width = math.min(_tileSize, constraints.maxWidth);
          final color = Color.lerp(_inactive, Colors.white, progress)!;
          return Material(
            type: MaterialType.transparency,
            child: InkWell(
              onTap: onTap,
              hoverColor: Colors.transparent,
              borderRadius: _tileRadius,
              child: Center(
                child: ExcludeSemantics(
                  child: SizedBox(
                    width: width,
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        SizedBox.square(
                          dimension: 30,
                          child: Transform.scale(
                            scale: (23 + 7 * progress) / 30,
                            child: Image.asset(
                              'assets/images/tabs/${tab.name}.png',
                              fit: BoxFit.contain,
                              color: color,
                              colorBlendMode: BlendMode.srcIn,
                            ),
                          ),
                        ),
                        const SizedBox(height: 4),
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 2),
                          child: SizedBox(
                            height: 16,
                            child: FittedBox(
                              fit: BoxFit.scaleDown,
                              child: Text(
                                label,
                                maxLines: 1,
                                style: TextStyle(
                                  color: color,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  height: 1.15,
                                ),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
