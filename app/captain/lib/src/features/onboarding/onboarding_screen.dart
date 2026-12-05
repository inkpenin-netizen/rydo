import 'package:flutter/material.dart';
import '../login/login_screen.dart';

class OnboardingScreen extends StatelessWidget {
  const OnboardingScreen({super.key});

  static const _navy = Color(0xFF10183E);
  static const _blue = Color(0xFF0866F5);

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: Colors.white,
    body: SafeArea(
      child: LayoutBuilder(
        builder: (context, constraints) => SingleChildScrollView(
          child: ConstrainedBox(
            constraints: BoxConstraints(minHeight: constraints.maxHeight),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(24, 22, 24, 24),
              child: Column(
                children: [
                  SizedBox(
                    height: constraints.maxHeight * 0.55,
                    width: double.infinity,
                    child: Image.asset(
                      'assets/images/delivery_captain.png',
                      fit: BoxFit.contain,
                      semanticLabel:
                          'Captain delivering medicines on a scooter',
                    ),
                  ),
                  const SizedBox(height: 12),
                  const Text(
                    'Deliver Medicines\nSafely & On Time',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: _navy,
                      fontSize: 28,
                      height: 1.15,
                      fontWeight: FontWeight.w800,
                      letterSpacing: -0.7,
                    ),
                  ),
                  const SizedBox(height: 12),
                  const Text(
                    'Pick up from medical stores\nand deliver to customers.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: _navy, fontSize: 15, height: 1.45),
                  ),
                  const SizedBox(height: 22),
                  const Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [_PageDot(active: true), _PageDot(), _PageDot()],
                  ),
                  const SizedBox(height: 24),
                  SizedBox(
                    width: double.infinity,
                    height: 54,
                    child: FilledButton(
                      style: FilledButton.styleFrom(
                        backgroundColor: _blue,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                      ),
                      onPressed: () => Navigator.of(context).pushReplacement(
                        MaterialPageRoute<void>(
                          builder: (_) => const LoginScreen(),
                        ),
                      ),
                      child: const Text(
                        'Get Started',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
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
    ),
  );
}

class _PageDot extends StatelessWidget {
  const _PageDot({this.active = false});

  final bool active;

  @override
  Widget build(BuildContext context) => Container(
    width: active ? 8 : 6,
    height: active ? 8 : 6,
    margin: const EdgeInsets.symmetric(horizontal: 4),
    decoration: BoxDecoration(
      color: active ? OnboardingScreen._blue : const Color(0xFFD4DDF0),
      shape: BoxShape.circle,
    ),
  );
}
