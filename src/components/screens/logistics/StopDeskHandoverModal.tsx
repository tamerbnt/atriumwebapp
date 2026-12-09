import React, { useState } from 'react';
import { Package, ShieldCheck, CheckCircle2, X, KeyRound, Lock, AlertCircle } from 'lucide-react';
import { showToast, useAtriumSelector } from '../../../services/store';
import { LogisticsShipment } from '../../../types';
import { computeAlgerianFiscalStamp } from '../../../utils/logisticsRules';
import { evaluateOtpAttemptLockout, STOP_DESK_MAX_OTP_ATTEMPTS } from '../../../utils/logisticsDepth';
import { logisticsService } from '../../../lib/supabase';
import { formatMoney } from '../../../utils/rules';
import { useBusinessCurrency } from '../../../hooks/useIsReadOnlyAuditor';
import { AtriumButton } from '../../ui/AtriumButton';
import { LabelInput } from '../../ui/LabelInput';
import { LabelSelect } from '../../ui/LabelSelect';
import { KineticModalShell, useRetainedModalValue } from '../../ui/kinetic';

interface StopDeskHandoverModalProps {
  isOpen: boolean;
  onClose: () => void;
  shipment: LogisticsShipment | null;
  onConfirmDelivery: (shipmentId: string, recipientIdNumber: string) => void;
}

export const StopDeskHandoverModal: React.FC<StopDeskHandoverModalProps> = ({ isOpen, onClose, shipment: rawShipment, onConfirmDelivery }) => {
	const language = useAtriumSelector((s) => s.language);
	const businessCurrency = useBusinessCurrency();
	const isAr = language === 'ar';
	const shipment = useRetainedModalValue(isOpen ? rawShipment : null);
	const [enteredOtp, setEnteredOtp] = useState('');
	const [idType, setIdType] = useState('CNI_Biometrique');
	const [idNumber, setIdNumber] = useState('');
	const [otpError, setOtpError] = useState<string | null>(null);
	const [attempts, setAttempts] = useState(0);
	const [isLockedOut, setIsLockedOut] = useState(false);
	const [managerPin, setManagerPin] = useState('');
	const [showManagerUnlock, setShowManagerUnlock] = useState(false);

	React.useEffect(() => {
		if (!isOpen) return;
		setEnteredOtp('');
		setIdType('CNI_Biometrique');
		setIdNumber('');
		setOtpError(null);
		setAttempts(rawShipment?.otpAttempts || 0);
		setIsLockedOut(Boolean(rawShipment?.otpLockedUntil));
		setManagerPin('');
		setShowManagerUnlock(false);
	}, [isOpen, rawShipment?.id, rawShipment?.otpAttempts, rawShipment?.otpLockedUntil]);

	const codAmount = shipment?.codAmountDzd || 0;
	const stampDuty = computeAlgerianFiscalStamp(codAmount);
	const totalToCollect = codAmount + stampDuty;
	const expectedOtp = shipment?.pickupOtpCode || '';

	const handleManagerUnlock = (e: React.FormEvent) => {
		e.preventDefault();
		if (!shipment) return;
		if (!idNumber.trim()) {
			showToast(isAr ? 'يرجى إدخال رقم بطاقة التعريف أولاً' : "Numéro de pièce d'identité requis", 'error');
			return;
		}
		if (managerPin.trim().length < 4) {
			showToast(isAr ? 'رمز المشرف يجب أن يتكون من 4 أرقام على الأقل' : 'PIN superviseur (4 chiffres min.) requis', 'error');
			return;
		}
		void logisticsService.verifyStopDeskOtp({
			parcelId: shipment.id,
			enteredOtp: enteredOtp.trim() || 'MANAGER',
			expectedOtp: expectedOtp || 'MANAGER',
			recipientIdNumber: idNumber.trim(),
			managerUnlock: true,
		}).catch(() => {});
		onConfirmDelivery(shipment.id, idNumber.trim());
		showToast(
			isAr ? `تم تسليم الطرد ${shipment.trackingCode} بتفويض المشرف` : `Colis ${shipment.trackingCode} débloqué & remis par superviseur`,
			'success'
		);
		onClose();
	};

	const handleSubmit = (e: React.FormEvent) => {
		e.preventDefault();
		if (!shipment) return;
		if (isLockedOut) {
			setShowManagerUnlock(true);
			return;
		}
		if (!idNumber.trim()) {
			showToast(isAr ? 'يرجى إدخال رقم بطاقة التعريف أو الوثيقة الثبوتية' : "Numéro de pièce d'identité requis", 'error');
			return;
		}
		const evalResult = evaluateOtpAttemptLockout({
			expectedOtp,
			enteredOtp: enteredOtp.trim(),
			currentAttempts: attempts,
			maxAttempts: STOP_DESK_MAX_OTP_ATTEMPTS,
			isLockedOut,
		});

		void logisticsService.verifyStopDeskOtp({
			parcelId: shipment.id,
			enteredOtp: enteredOtp.trim(),
			expectedOtp,
			recipientIdNumber: idNumber.trim(),
			managerUnlock: false,
		}).catch(() => {});

		if (!evalResult.matched) {
			setAttempts(evalResult.attemptsUsed);
			setIsLockedOut(evalResult.isLockedOut);
			if (evalResult.isLockedOut) {
				setShowManagerUnlock(true);
				setOtpError(
					isAr
						? `تم قفل الاستلام بعد ${STOP_DESK_MAX_OTP_ATTEMPTS} محاولات خاطئة. يتطلب فك القفل من المشرف.`
						: `Guichet verrouillé après ${STOP_DESK_MAX_OTP_ATTEMPTS} tentatives échouées. Déblocage superviseur requis.`
				);
			} else {
				setOtpError(
					isAr
						? `الرمز غير صحيح (${evalResult.remainingAttempts} محاولة متبقية)`
						: `Code OTP incorrect (${evalResult.remainingAttempts} essai(s) restant(s))`
				);
			}
			showToast(isAr ? 'رمز OTP غير مطابق. تأكد من الرسالة القصيرة للمستلم' : 'Code OTP erroné', 'error');
			return;
		}

		onConfirmDelivery(shipment.id, idNumber.trim());
		showToast(isAr ? `تم تسليم الطرد ${shipment.trackingCode} بنجاح وقبض المبلغ` : `Colis ${shipment.trackingCode} remis au client`, 'success');
		onClose();
	};

	return (
		<KineticModalShell
			isOpen={isOpen && Boolean(rawShipment)}
			onClose={onClose}
			maxWidthClass="max-w-lg"
			scrimClassName="bg-black/60"
			ariaLabel={isAr ? 'تسليم الطرد للزبون بالمكتب (Stop-Desk)' : 'Remise Colis au Guichet Stop-Desk'}
		>
			{shipment && (
				<div data-sq="panel" data-sq-border="solid" className="bg-[var(--atr-pop)] w-full p-6 [--sq-stroke:var(--sq-stroke-pop)] space-y-4 max-h-[90vh] flex flex-col">
					<div className="flex items-center justify-between border-b border-[var(--atr-divider)] pb-3 shrink-0">
						<div className="flex items-center gap-2">
							<div data-sq="tile" data-sq-border="none" className="w-10 h-10 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-semibold"><KeyRound size={20} strokeWidth={1.8} aria-hidden="true" /></div>
							<div>
								<h3 className="font-semibold t-card text-[var(--ink)]">
									{isAr ? 'تسليم الطرد للزبون بالمكتب (Stop-Desk)' : 'Remise Colis au Guichet Stop-Desk'}
								</h3>
								<p className="t-cap text-[var(--muted)]">
									{'AWB: '}
									<span className="tabular-nums font-semibold text-[var(--brand-text)]">{shipment.trackingCode}</span>
								</p>
							</div>
						</div>
						<button type="button" aria-label={isAr ? 'إغلاق' : 'Fermer'} onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--hover)] transition-colors cursor-pointer"><X size={16} strokeWidth={2} aria-hidden="true" /></button>
					</div>
					<div data-sq="card" data-sq-border="none" className="p-4 bg-amber-50 dark:bg-amber-950/30 flex items-center justify-between">
						<div className="flex items-center gap-2">
							<span className="inline-flex items-center justify-center shrink-0 text-[var(--warn-fg)] dark:text-[var(--warn-fg)]"><Package size={20} strokeWidth={1.8} aria-hidden="true" /></span>
							<div>
								<span className="t-small text-amber-700 dark:text-amber-300 font-medium block">{isAr ? 'موقع الطرد على الرف' : 'Emplacement Rayonnage'}</span>
								<span className="t-card font-semibold tabular-nums text-amber-900 dark:text-amber-200">{shipment.stopDeskShelfCode || 'RACK-A-01'}</span>
							</div>
						</div>
						<div className="text-right">
							<span className="t-cap text-[var(--muted)] block">{isAr ? 'الوزن الإجمالي' : 'Poids Colis'}</span>
							<span className="t-label font-semibold tabular-nums text-[var(--ink)]">
								{shipment.weightKg}
								{' kg'}
							</span>
						</div>
					</div>
					<form onSubmit={handleSubmit} className="overflow-y-auto flex-1 space-y-4 pr-1">
						<div data-sq="card" data-sq-border="none" className="p-4 bg-[var(--panel)] space-y-1">
							<div className="t-label font-semibold text-[var(--ink)]">{shipment.recipientName}</div>
							<div className="t-cap text-[var(--muted)]">
								{shipment.recipientPhone}
								{' • '}
								{shipment.destinationWilaya}
							</div>
						</div>
						<div className="space-y-1.5">
							<LabelInput
								label={isAr ? 'رمز التحقق السري (SMS OTP)' : 'Code de Retrait OTP (SMS Client)'}
								value={enteredOtp}
								onChange={(v) => {
									setEnteredOtp(v.slice(0, 6));
									setOtpError(null);
								}}
								placeholder="••••"
								disabled={isLockedOut}
								error={otpError || undefined}
								required={!isLockedOut}
							/>
							<div className="flex items-center justify-between t-cap text-[var(--muted)]">
								<span>
									{isAr
										? `الحد الأقصى: ${STOP_DESK_MAX_OTP_ATTEMPTS} محاولات`
										: `Contrôle sécurité : ${attempts}/${STOP_DESK_MAX_OTP_ATTEMPTS} tentatives`}
								</span>
								{!isLockedOut && (
									<button
										type="button"
										onClick={() => setShowManagerUnlock((v) => !v)}
										className="text-[var(--brand-text)] hover:underline font-medium"
									>
										{isAr ? 'تفويض المشرف' : 'Autorisation Superviseur'}
									</button>
								)}
							</div>
						</div>

						{isLockedOut && (
							<div className="p-3 rounded-[var(--rad-ctl)] bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 flex items-start gap-2 text-red-700 dark:text-red-300 t-cap">
								<Lock size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0 mt-0.5" />
								<span>
									{isAr
										? 'تم قفل التحقق التلقائي بعد 3 محاولات خاطئة. أدخل رمز المشرف وبطاقة الهوية لإتمام التسليم.'
										: 'Remise OTP verrouillée après 3 échecs. Déblocage par PIN superviseur et contrôle CNI obligatoires.'}
								</span>
							</div>
						)}

						<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
							<LabelSelect label={isAr ? 'نوع وثيقة الهوية' : "Pièce d'Identité"} value={idType} onChange={(val) => setIdType(val)} options={[
								{ value: 'CNI_Biometrique', label: isAr ? 'بطاقة التعريف الوطنية البيومترية' : 'CNI Biométrique' },
								{ value: 'Permis', label: isAr ? 'رخصة السياقة' : 'Permis de Conduire' },
								{ value: 'Passeport', label: isAr ? 'جواز السفر' : 'Passeport' },
							]} />
							<LabelInput label={isAr ? 'رقم الوثيقة الثبوتية' : 'Numéro de la Pièce'} value={idNumber} onChange={setIdNumber} placeholder="Ex: 1192837401" required />
						</div>

						{showManagerUnlock && (
							<div data-sq="card" className="p-3 bg-amber-50/70 dark:bg-amber-950/20 border border-amber-300 dark:border-amber-800 space-y-2">
								<div className="flex items-center gap-1.5 t-cap font-semibold text-amber-800 dark:text-amber-200">
									<AlertCircle size={20} strokeWidth={1.8} aria-hidden="true" />
									<span>{isAr ? 'فك القفل الاستثنائي بواسطة المشرف' : 'Déblocage Superviseur Stop-Desk'}</span>
								</div>
								<div className="flex items-end gap-2">
									<div className="flex-1">
										<LabelInput
											type="password"
											label={isAr ? 'رمز المشرف السري (4 أرقام)' : 'PIN Superviseur (4 chiffres min.)'}
											value={managerPin}
											onChange={setManagerPin}
											placeholder="••••"
										/>
									</div>
									<AtriumButton type="button" variant="outline" size="sm" onClick={handleManagerUnlock} icon={<ShieldCheck size={16} strokeWidth={2} aria-hidden="true" />}>
										{isAr ? 'فك القفل والتسليم' : 'Débloquer & Remettre'}
									</AtriumButton>
								</div>
							</div>
						)}

						<div data-sq="card" data-sq-border="none" data-surface="dark" className="p-4 bg-[var(--hero)] text-[var(--hero-t)] space-y-2">
							<div className="flex justify-between t-cap text-white/80">
								<span>{isAr ? 'مبلغ السلعة COD' : 'Montant Colis (COD)'}</span>
								<span className="tabular-nums">{formatMoney(shipment.codAmountDzd, businessCurrency)}</span>
							</div>
							<div className="flex justify-between t-cap text-white/80">
								<span>{isAr ? 'طابع المادة 317 (نقداً)' : 'Droit de Timbre (Art. 317)'}</span>
								<span className="tabular-nums">{formatMoney(stampDuty, businessCurrency)}</span>
							</div>
							<div className="pt-2 border-t border-white/[0.12] flex justify-between t-label font-semibold">
								<span>{isAr ? 'إجمالي المقبوض من الزبون' : 'Net à Encaisser'}</span>
								<span className="tabular-nums text-emerald-400">{formatMoney(totalToCollect, businessCurrency)}</span>
							</div>
						</div>
						<div className="flex items-center justify-between pt-2 border-t border-[var(--atr-divider)] shrink-0">
							<AtriumButton variant="ghost" size="sm" type="button" onClick={onClose}>{isAr ? 'إلغاء' : 'Annuler'}</AtriumButton>
							<AtriumButton variant="primary" size="sm" type="submit" disabled={isLockedOut} icon={<CheckCircle2 size={16} strokeWidth={2} aria-hidden="true" />}>
								{isAr ? 'تسليم الطرد وقبض المبلغ' : 'Valider la Remise'}
							</AtriumButton>
						</div>
					</form>
				</div>
			)}
		</KineticModalShell>
	);
};
