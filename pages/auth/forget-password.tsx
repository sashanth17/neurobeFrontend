import { useRouter } from "next/router";
import { APP_NAME } from "@/utils/constant.utils";
import { useDispatch, useSelector } from "react-redux";
import { IRootState } from "../../store";
import { useEffect, useState } from "react";
import {
  setPageTitle,
  toggleLocale,
  toggleRTL,
} from "../../store/themeConfigSlice";
import BlankLayout from "@/components/Layouts/BlankLayout";
import { useTranslation } from "react-i18next";
import Dropdown from "@/components/Dropdown";
import IconCaretDown from "@/components/Icon/IconCaretDown";
import IconMail from "@/components/Icon/IconMail";
import { Failure, Success, useSetState } from "@/utils/function.utils";
import * as Yup from "yup";
import * as Validation from "@/utils/validation.utils";
import Models from "@/imports/models.import";
import TextInput from "@/components/FormFields/TextInput.component";
import IconLockDots from "@/components/Icon/IconLockDots";
import { ArrowLeft, ArrowRight, KeyRound, Loader, Lock } from "lucide-react";

const RecoverIdBox = () => {
  const dispatch = useDispatch();
  useEffect(() => {
    dispatch(setPageTitle("Forgot Password | AURAIQ"));
  }, [dispatch]);
  const router = useRouter();

  const [state, setState] = useSetState({
    email: "",
    btnLoading: false,
    errors: {},
  });

  const handleSubmit = async () => {
    console.log("✌️handleSubmit --->");
    try {
      setState({ btnLoading: true, errors: {} });
      const body = {
        email: state.email,
      };
      console.log("✌️body --->", body);

      // Assuming Validation.forgotPassword exists
      await Validation.forgotPassword.validate(body, { abortEarly: false });

      const res: any = await Models.auth.forget_password(body);

      setState({
        btnLoading: false,
        email: "",
        errors: {},
      });

      Success(
        res?.message ||
        "Password reset link sent successfully! Please check your email.",
      );

      router.push("/auth/signin");
    } catch (error) {
      setState({ btnLoading: false });
      if (error instanceof Yup.ValidationError) {
        const validationErrors: { [key: string]: string } = {};
        error.inner.forEach((err) => {
          if (err.path) {
            validationErrors[err.path] = err.message;
          }
        });
        console.log("✌️validationErrors --->", validationErrors);

        setState({ errors: validationErrors });
      } else {
        console.log("error", error);
        Failure((error as any).error || "An error occurred. Please try again.");
      }
    }
  };

  const submitForm = (e: any) => {
    e.preventDefault();
    router.push("/");
  };
  const isRtl =
    useSelector((state: IRootState) => state.themeConfig.rtlClass) === "rtl"
      ? true
      : false;

  const themeConfig = useSelector((state: IRootState) => state.themeConfig);
  const setLocale = (flag: string) => {
    setFlag(flag);
    if (flag.toLowerCase() === "ae") {
      dispatch(toggleRTL("rtl"));
    } else {
      dispatch(toggleRTL("ltr"));
    }
  };
  const [flag, setFlag] = useState("");
  useEffect(() => {
    setLocale(localStorage.getItem("i18nextLng") || themeConfig.locale);
  }, []);

  const { t, i18n } = useTranslation();

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#F7F9FE] p-4 font-inter selection:bg-[#082A56] selection:text-white dark:bg-[#060818] sm:p-6">
      {/* Background ambient lighting effects */}
      <div className="pointer-events-none absolute -left-40 -top-40 h-[460px] w-[460px] rounded-full bg-[#5C28CA]/10 blur-3xl filter dark:bg-[#5C28CA]/20" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-[460px] w-[460px] rounded-full bg-[#015fc6]/10 blur-3xl filter dark:bg-[#015fc6]/15" />

      <div className="relative z-10 w-full max-w-[460px]">
        {/* AuraIQ Brand Logo */}
        {/* <div className="mb-6 flex items-center justify-center">
          <div
            className="inline-flex items-center rounded-2xl px-5 py-2.5 shadow-md"
            style={{ background: "linear-gradient(120deg, #015fc6 0%, #015fc6 48%, #015fc6 100%)" }}
          >
            <img
              src="/assets/images/auraiq/white_logo.webp"
              alt={`${APP_NAME} Logo`}
              className="h-10 w-auto object-contain"
            />
          </div>
        </div> */}

        <div className="rounded-3xl border border-[#eceffb] bg-white px-6 py-8 shadow-[0_20px_50px_-15px_rgba(29,14,255,0.12)] dark:border-gray-800 dark:bg-[#0e1726] sm:px-9 sm:py-9">
          <div className="mx-auto w-full">
            <div className="mb-6 text-center">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#c7d2fe] bg-[#d3f4ff] px-3 py-1 !text-xs font-bold tracking-wide !text-[#003d8e] dark:border-indigo-800 dark:bg-[#5C28CA]/20 dark:!text-[#c4a6ff]">
                <KeyRound className="h-3.5 w-3.5 shrink-0" />
                Account Recovery
              </div>
              <h1 className="mt-3 !text-2xl font-extrabold tracking-tight text-[#040e1d] dark:text-white !leading-snug">
                Forget Password
              </h1>
              <p className="mt-1.5 !text-[13.5px] !font-normal text-slate-500 dark:text-gray-400">
                Enter your email to recover your ID
              </p>
            </div>

            <div className="space-y-4">
              <TextInput
                name="email"
                type="text"
                title="Institutional Email"
                placeholder="e.g. coordinator@institution.edu"
                value={state.email}
                onChange={(e) => setState({ email: e.target.value })}
                error={state.errors?.email}
                icon={<IconMail fill={true} />}
                className="!h-11 !rounded-xl !border-[#DDE3FA] bg-[#fff]/70 !text-sm font-medium text-slate-800 placeholder:text-slate-400 transition focus:bg-white focus:!border-[#003d8e] focus:!ring-2 focus:!ring-[#003d8e]/15 dark:!border-gray-700 dark:bg-[#121e32] dark:text-white"
              />

              <button
                onClick={() => handleSubmit()}
                type="button"
                disabled={state.btnLoading}
                className="!mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-xl border-0 !text-sm font-bold !text-white [&_span]:!text-sm [&_span]:!font-bold [&_span]:!text-white shadow-[0_10px_24px_-6px_rgba(29,14,255,0.45)] transition hover:opacity-95 hover:shadow-[0_14px_28px_-6px_rgba(110,51,249,0.5)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                style={{ background: "linear-gradient(120deg, #015fc6 0%, #015fc6 48%, #015fc6 100%)" }}
              >
                {state.btnLoading ? (
                  <Loader className="h-4 w-4 animate-spin text-white" />
                ) : (
                  <>
                    <span>Send Reset Link</span>
                    <ArrowRight className="h-4 w-4 text-white shrink-0" />
                  </>
                )}
              </button>

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => router.push("/auth/signin")}
                  className="inline-flex items-center gap-1.5 !text-[13px] font-bold text-[#003d8e] transition hover:text-[#6E33F9] hover:underline dark:text-[#a884f7]"
                >
                  <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                  <span>Back to Sign In</span>
                </button>
              </div>
            </div>

            <div className="mt-6 border-t border-[#eceffb] pt-4 text-center dark:border-gray-800">
              <p className="flex items-center justify-center gap-1.5 !text-xs font-medium text-slate-500 dark:text-gray-400">
                <Lock className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span>Protected by 256-bit SSL Academic Encryption</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
RecoverIdBox.getLayout = (page: any) => {
  return <BlankLayout>{page}</BlankLayout>;
};
export default RecoverIdBox;
