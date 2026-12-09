import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../app_palette.dart';
import '../captain_locale.dart';

const welcomeTeal = AppPalette.cyan;

class WelcomeLayout extends StatelessWidget {
  const WelcomeLayout({
    super.key,
    required this.children,
    this.landing = false,
    this.topSpacing = 28,
  });

  final List<Widget> children;
  final bool landing;
  final double topSpacing;

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: AppPalette.white,
    body: SafeArea(
      child: LayoutBuilder(
        builder: (context, viewport) {
          final width = math.min(viewport.maxWidth, 460.0);
          final art = Image.asset(
            'assets/images/login/city_rider.png',
            width: width,
            height: landing
                ? math.min(width * 1.14, viewport.maxHeight * .53)
                : width * .585,
            fit: BoxFit.cover,
            alignment: Alignment(landing ? .63 : 0, 0),
            excludeFromSemantics: true,
          );
          return Align(
            alignment: Alignment.topCenter,
            child: SizedBox(
              width: width,
              child: SingleChildScrollView(
                keyboardDismissBehavior:
                    ScrollViewKeyboardDismissBehavior.onDrag,
                child: Column(
                  children: [
                    Stack(
                      children: [
                        if (landing)
                          ClipPath(clipper: const _LandingCurve(), child: art)
                        else
                          art,
                        if (Navigator.of(context).canPop())
                          Positioned(
                            top: 8,
                            left: 8,
                            child: IconButton.filledTonal(
                              tooltip: MaterialLocalizations.of(
                                context,
                              ).backButtonTooltip,
                              onPressed: () => Navigator.of(context).maybePop(),
                              style: IconButton.styleFrom(
                                backgroundColor: AppPalette.white.withValues(
                                  alpha: .92,
                                ),
                                foregroundColor: AppPalette.navy,
                              ),
                              icon: const BackButtonIcon(),
                            ),
                          ),
                      ],
                    ),
                    Padding(
                      padding: EdgeInsets.fromLTRB(
                        width * .11,
                        topSpacing,
                        width * .11,
                        12,
                      ),
                      child: Column(children: children),
                    ),
                    if (landing)
                      Image.asset(
                        'assets/images/login/delivery_journey.png',
                        excludeFromSemantics: true,
                      ),
                    const SizedBox(height: 12),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    ),
  );
}

class _LandingCurve extends CustomClipper<Path> {
  const _LandingCurve();

  @override
  Path getClip(Size size) {
    final shoulder = size.height * .82;
    return Path()
      ..lineTo(size.width, 0)
      ..lineTo(size.width, shoulder)
      ..quadraticBezierTo(size.width * .5, size.height * 1.18, 0, shoulder)
      ..close();
  }

  @override
  bool shouldReclip(_LandingCurve oldClipper) => false;
}

class WelcomeButton extends StatelessWidget {
  const WelcomeButton(
    this.label, {
    super.key,
    this.onPressed,
    this.outlined = false,
    this.busy = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool outlined;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    final child = busy
        ? const SizedBox.square(
            dimension: 20,
            child: CircularProgressIndicator(strokeWidth: 2),
          )
        : Text(context.tr(label), textAlign: TextAlign.center);
    return ConstrainedBox(
      constraints: const BoxConstraints(minWidth: 216),
      child: outlined
          ? OutlinedButton(
              onPressed: onPressed,
              style: OutlinedButton.styleFrom(
                foregroundColor: AppPalette.navy,
                side: const BorderSide(color: welcomeTeal),
                minimumSize: const Size(0, 48),
              ),
              child: child,
            )
          : FilledButton(
              onPressed: busy ? null : onPressed,
              style: FilledButton.styleFrom(
                backgroundColor: AppPalette.cyan,
                foregroundColor: AppPalette.ink,
                minimumSize: const Size(0, 48),
              ),
              child: child,
            ),
    );
  }
}

InputDecoration welcomeInput(BuildContext context, String label, String hint) {
  final border = OutlineInputBorder(
    borderRadius: BorderRadius.circular(30),
    borderSide: const BorderSide(color: welcomeTeal),
  );
  return InputDecoration(
    labelText: context.tr(label),
    hintText: context.tr(hint),
    errorMaxLines: 4,
    floatingLabelBehavior: FloatingLabelBehavior.always,
    contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
    border: border,
    enabledBorder: border,
    focusedBorder: border.copyWith(
      borderSide: const BorderSide(color: welcomeTeal, width: 2),
    ),
  );
}

class WelcomeTitle extends StatelessWidget {
  const WelcomeTitle(this.title, {super.key});

  final String title;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 36),
    child: Text(
      context.tr(title),
      textAlign: TextAlign.center,
      style: const TextStyle(
        fontSize: 21,
        fontWeight: FontWeight.w700,
        color: AppPalette.ink,
      ),
    ),
  );
}

Route<T> welcomeRoute<T>({
  required WidgetBuilder builder,
  RouteSettings? settings,
}) => PageRouteBuilder<T>(
  settings: settings,
  transitionDuration: const Duration(milliseconds: 260),
  reverseTransitionDuration: const Duration(milliseconds: 200),
  pageBuilder: (context, animation, secondaryAnimation) => builder(context),
  transitionsBuilder: (context, animation, secondaryAnimation, child) {
    if (MediaQuery.disableAnimationsOf(context)) return child;
    final progress = animation.drive(CurveTween(curve: Curves.easeOutCubic));
    return FadeTransition(
      opacity: progress,
      child: SlideTransition(
        position: progress.drive(
          Tween(begin: const Offset(.035, 0), end: Offset.zero),
        ),
        child: child,
      ),
    );
  },
);
