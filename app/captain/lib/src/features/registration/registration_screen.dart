import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../core/captain_locale.dart';
import '../../core/captain_api.dart';
import '../../core/widgets/welcome_layout.dart';

class RegistrationScreen extends StatefulWidget {
  const RegistrationScreen({super.key});
  @override
  State<RegistrationScreen> createState() => _RegistrationScreenState();
}

class _RegistrationScreenState extends State<RegistrationScreen> {
  final _form = GlobalKey<FormState>();
  static final _phonePattern = RegExp(r'^\+?[0-9]{10,15}$');
  static final _otpPattern = RegExp(r'^\d{6}$');
  final _phone = TextEditingController();
  final _otp = TextEditingController();
  String? _requestedPhone;
  String? _verifiedPhone;
  String? _developmentCode;
  bool _sendingCode = false;

  String get _phoneNumber => _phone.text.replaceAll(' ', '');

  final _name = TextEditingController();
  final _email = TextEditingController();
  final _otherCity = TextEditingController();
  String? _city;
  String? _error;
  bool _saving = false;
  static const _cities = [
    'Chennai',
    'Bengaluru',
    'Hyderabad',
    'Mumbai',
    'Delhi',
    'Pune',
    'Coimbatore',
    'Other',
  ];

  @override
  void dispose() {
    _phone.dispose();
    _otp.dispose();
    _name.dispose();
    _email.dispose();
    _otherCity.dispose();
    super.dispose();
  }

  Future<void> _sendCode() async {
    if (_sendingCode || _saving) return;
    final phone = _phoneNumber;
    if (!_phonePattern.hasMatch(phone)) {
      setState(() => _error = 'Enter a valid mobile number');
      return;
    }
    setState(() {
      _sendingCode = true;
      _error = null;
    });
    try {
      final code = await CaptainApi.instance.sendOtp(phone);
      if (!mounted) return;
      setState(() {
        _requestedPhone = phone;
        _developmentCode = code;
        _otp.clear();
      });
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _sendingCode = false);
    }
  }

  Future<void> _continue() async {
    if (_sendingCode || _saving || !_form.currentState!.validate()) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final api = CaptainApi.instance;
      final phone = _phoneNumber;
      if (_verifiedPhone != phone) {
        await api.verifyOtp(phone, _otp.text.trim());
        if (!mounted) return;
        _verifiedPhone = phone;
      }
      await api.updateProfile({
        'name': _name.text.trim(),
        'email': _email.text.trim(),
        'city': _city == 'Other' ? _otherCity.text.trim() : _city,
      });
      if (mounted) {
        Navigator.of(context).pushReplacementNamed('/new-credentials');
      }
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) => WelcomeLayout(
    children: [
      const WelcomeTitle('Enter your details'),
      AutofillGroup(
        child: Form(
          key: _form,
          child: Column(
            children: [
              TextFormField(
                controller: _name,
                enabled: !_saving,
                autofillHints: const [AutofillHints.name],
                textInputAction: TextInputAction.next,
                decoration: welcomeInput(context, 'Enter your name', 'Name'),
                validator: (value) => (value?.trim().length ?? 0) >= 2
                    ? null
                    : context.tr('Enter your full name'),
              ),
              const SizedBox(height: 24),
              TextFormField(
                controller: _email,
                enabled: !_saving,
                keyboardType: TextInputType.emailAddress,
                autofillHints: const [AutofillHints.email],
                textInputAction: TextInputAction.next,
                decoration: welcomeInput(
                  context,
                  'Enter your email',
                  'user@email.com',
                ),
                validator: (value) =>
                    RegExp(
                      r'^[^\s@]+@[^\s@]+\.[^\s@]+$',
                    ).hasMatch(value?.trim() ?? '')
                    ? null
                    : context.tr('Enter a valid email address'),
              ),
              const SizedBox(height: 24),
              TextFormField(
                controller: _phone,
                enabled: !_saving && !_sendingCode,
                readOnly: _verifiedPhone != null,
                keyboardType: TextInputType.phone,
                autofillHints: const [AutofillHints.telephoneNumber],
                inputFormatters: [
                  FilteringTextInputFormatter.allow(RegExp(r'[0-9+ ]')),
                  LengthLimitingTextInputFormatter(18),
                ],
                onChanged: (_) => setState(() {
                  _requestedPhone = null;
                  _developmentCode = null;
                  _error = null;
                  _otp.clear();
                }),
                decoration: welcomeInput(
                  context,
                  'Enter your phone',
                  'Mobile number',
                ),
                validator: (_) => _phonePattern.hasMatch(_phoneNumber)
                    ? null
                    : context.tr('Enter a valid mobile number'),
              ),
              if (_verifiedPhone == null)
                const Padding(
                  padding: EdgeInsets.only(top: 8),
                  child: Text(
                    'By requesting a code, you agree to phone verification by Google Firebase. SMS rates may apply.',
                    style: TextStyle(fontSize: 12),
                  ),
                ),
              if (_verifiedPhone == null)
                Align(
                  alignment: AlignmentDirectional.centerEnd,
                  child: TextButton(
                    onPressed: _saving || _sendingCode ? null : _sendCode,
                    child: CaptainText(
                      _sendingCode ? 'Sending OTP…' : 'Send OTP',
                    ),
                  ),
                ),
              if (_requestedPhone != null && _verifiedPhone == null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: _developmentCode == null
                      ? const CaptainText('OTP sent!')
                      : CaptainText(
                          'Development OTP: {code}',
                          values: {'code': _developmentCode!},
                        ),
                ),
              if (_verifiedPhone == null) ...[
                TextFormField(
                  controller: _otp,
                  enabled: !_saving && !_sendingCode,
                  keyboardType: TextInputType.number,
                  autofillHints: const [AutofillHints.oneTimeCode],
                  inputFormatters: [
                    FilteringTextInputFormatter.digitsOnly,
                    LengthLimitingTextInputFormatter(6),
                  ],
                  decoration: welcomeInput(
                    context,
                    'Enter OTP',
                    'One Time Password',
                  ),
                  validator: (value) {
                    if (_requestedPhone != _phoneNumber) {
                      return context.tr('Request a code first.');
                    }
                    return _otpPattern.hasMatch(value ?? '')
                        ? null
                        : context.tr('Enter the 6-digit OTP');
                  },
                ),
                const SizedBox(height: 24),
              ] else
                const SizedBox(height: 24),
              DropdownButtonFormField<String>(
                initialValue: _city,
                isExpanded: true,
                decoration: welcomeInput(context, 'Enter your city', 'City'),
                hint: Text(context.tr('City')),
                items: [
                  for (final city in _cities)
                    DropdownMenuItem(
                      value: city,
                      child: Text(context.tr(city)),
                    ),
                ],
                onChanged: _saving
                    ? null
                    : (value) => setState(() => _city = value),
                validator: (value) =>
                    value == null ? context.tr('Select your city') : null,
              ),
              if (_city == 'Other') ...[
                const SizedBox(height: 24),
                TextFormField(
                  controller: _otherCity,
                  enabled: !_saving,
                  decoration: welcomeInput(context, 'Enter your city', 'City'),
                  validator: (value) => (value?.trim().length ?? 0) >= 2
                      ? null
                      : context.tr('Enter your city'),
                ),
              ],
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Text(
                    context.tr(_error!),
                    style: TextStyle(
                      color: Theme.of(context).colorScheme.error,
                    ),
                  ),
                ),
              const SizedBox(height: 34),
              WelcomeButton(
                'Continue',
                onPressed: _sendingCode ? null : _continue,
                busy: _saving,
              ),
            ],
          ),
        ),
      ),
    ],
  );
}
