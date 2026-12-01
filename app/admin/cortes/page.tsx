"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { SafeIcon as Icon } from "@/components/ui/SafeIcon";
import { useBarber } from "@/context/BarberContext";
import { getTodayLocalDateStr } from "@/lib/timeUtils";

type AppointmentFilter = "TODOS" | "PENDENTES" | "VALIDADOS";

export default function AdminCortes() {
    const { appointments, barbers, updateAppointmentStatus, refreshData } = useBarber();
    const refreshDataOnMount = useRef(refreshData);
    const [filter, setFilter] = useState<AppointmentFilter>("PENDENTES");
    const [searchTerm, setSearchTerm] = useState("");
    const [updatingAppointmentId, setUpdatingAppointmentId] = useState<string | null>(null);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const today = getTodayLocalDateStr();

    useEffect(() => {
        refreshDataOnMount.current();
    }, []);

    const todaysAppointments = useMemo(
        () => appointments.filter(appointment => appointment.date === today),
        [appointments, today]
    );

    const barberSummaries = useMemo(
        () => barbers.map(barber => {
            const appointmentsForBarber = todaysAppointments.filter(appointment =>
                String(appointment.barberId) === String(barber.id) ||
                (appointment.barberName || "").trim().toLowerCase() === barber.name.trim().toLowerCase()
            ).sort((a, b) => (a.time || "").localeCompare(b.time || ""));
            const search = searchTerm.trim().toLowerCase();
            const visibleAppointments = appointmentsForBarber.filter(appointment => {
                const status = (appointment.status || "").toLowerCase();
                const matchesFilter = filter === "TODOS"
                    || (filter === "PENDENTES" && status !== "concluido" && status !== "cancelado")
                    || (filter === "VALIDADOS" && status === "concluido");
                const matchesSearch = !search
                    || (appointment.clientName || "").toLowerCase().includes(search)
                    || (appointment.serviceName || "").toLowerCase().includes(search);

                return matchesFilter && matchesSearch;
            });

            return {
                barber,
                appointments: appointmentsForBarber,
                visibleAppointments,
                total: appointmentsForBarber.filter(appointment => appointment.status !== "cancelado").length,
                pending: appointmentsForBarber.filter(appointment =>
                    appointment.status !== "concluido" && appointment.status !== "cancelado"
                ).length,
                validated: appointmentsForBarber.filter(appointment => appointment.status === "concluido").length,
            };
        }),
        [barbers, filter, searchTerm, todaysAppointments]
    );

    const pendingToday = todaysAppointments.filter(
        appointment => appointment.status !== "concluido" && appointment.status !== "cancelado"
    ).length;
    const validatedToday = todaysAppointments.filter(appointment => appointment.status === "concluido").length;

    const handleRefresh = async () => {
        setIsRefreshing(true);
        setErrorMessage("");

        try {
            await refreshData();
        } catch (error) {
            console.error("Erro ao atualizar cortes do dia:", error);
            setErrorMessage("Não foi possível atualizar os cortes. Tente novamente.");
        } finally {
            setIsRefreshing(false);
        }
    };

    const handleValidate = async (appointmentId: string) => {
        setUpdatingAppointmentId(appointmentId);
        setErrorMessage("");

        try {
            await updateAppointmentStatus(appointmentId, "concluido");
        } catch (error) {
            console.error("Erro ao validar corte:", error);
            setErrorMessage("Não foi possível validar este corte. Tente novamente.");
        } finally {
            setUpdatingAppointmentId(null);
        }
    };

    const statusStyle = (status: string) => {
        switch ((status || "").toLowerCase()) {
            case "concluido":
                return "border-emerald-500/20 bg-emerald-500/10 text-emerald-400";
            case "cancelado":
                return "border-red-500/20 bg-red-500/10 text-red-400";
            case "em atendimento":
                return "border-blue-500/20 bg-blue-500/10 text-blue-400";
            default:
                return "border-amber-500/20 bg-amber-500/10 text-amber-400";
        }
    };

    return (
        <div className="min-h-screen bg-[#080a0f] p-4 text-white md:p-8">
            <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <p className="mb-2 text-[10px] font-black uppercase tracking-[0.25em] text-amber-400">
                        Operação diária
                    </p>
                    <h1 className="text-3xl font-black tracking-tight md:text-4xl">Validar cortes</h1>
                    <p className="mt-2 text-sm text-slate-400">
                        Acompanhe os atendimentos de hoje por barbeiro e confirme os cortes realizados.
                    </p>
                </div>
                <div className="flex flex-col gap-2 sm:items-end">
                    <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm font-bold text-slate-300">
                        <Icon name="Calendar" className="h-4 w-4 text-amber-400" />
                        {new Date(`${today}T12:00:00`).toLocaleDateString("pt-BR", {
                            weekday: "long",
                            day: "2-digit",
                            month: "long",
                            year: "numeric",
                        })}
                    </div>
                    <button
                        type="button"
                        onClick={handleRefresh}
                        disabled={isRefreshing}
                        className="flex items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-2 text-xs font-black uppercase tracking-wide text-slate-300 transition hover:border-amber-500/30 hover:text-amber-400 disabled:cursor-wait disabled:opacity-60"
                    >
                        <Icon name="RefreshCw" className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
                        {isRefreshing ? "Atualizando..." : "Atualizar lista"}
                    </button>
                </div>
            </header>

            <div className="mb-6 grid grid-cols-2 gap-3 sm:max-w-xl">
                <div className="rounded-2xl border border-amber-500/15 bg-amber-500/[0.06] p-4">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Aguardando validação</p>
                    <p className="mt-1 text-2xl font-black text-amber-400">{pendingToday}</p>
                </div>
                <div className="rounded-2xl border border-emerald-500/15 bg-emerald-500/[0.06] p-4">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Cortes validados hoje</p>
                    <p className="mt-1 text-2xl font-black text-emerald-400">{validatedToday}</p>
                </div>
            </div>

            {errorMessage && (
                <div role="alert" className="mb-5 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                    {errorMessage}
                </div>
            )}

            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="flex items-center gap-2 text-lg font-black">
                    <Icon name="Users" className="h-5 w-5 text-amber-400" />
                    Agenda dos barbeiros
                </h2>
                <div className="flex flex-col gap-3 sm:flex-row">
                    <label className="relative block sm:w-64">
                        <Icon name="Search" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                        <input
                            value={searchTerm}
                            onChange={event => setSearchTerm(event.target.value)}
                            placeholder="Buscar cliente ou serviço"
                            className="h-11 w-full rounded-xl border border-white/10 bg-black/20 pl-10 pr-3 text-sm text-white outline-none transition focus:border-amber-500/50"
                        />
                    </label>
                    <div className="flex rounded-xl border border-white/[0.07] bg-black/20 p-1">
                        {(["PENDENTES", "VALIDADOS", "TODOS"] as AppointmentFilter[]).map(option => (
                            <button
                                key={option}
                                type="button"
                                onClick={() => setFilter(option)}
                                className={`rounded-lg px-3 py-2 text-[9px] font-black tracking-wider transition-colors ${
                                    filter === option ? "bg-amber-500 text-black" : "text-slate-400 hover:text-white"
                                }`}
                            >
                                {option}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {barberSummaries.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/10 bg-[#0d111a] px-5 py-12 text-center text-sm text-slate-500">
                    Nenhum barbeiro cadastrado.
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    {barberSummaries.map(({ barber, appointments: barberAppointments, visibleAppointments, total, pending, validated }, barberIndex) => (
                        <section
                            key={barber.id}
                            className="min-w-0 rounded-2xl border border-white/[0.07] bg-[#0d111a] p-4 md:p-6"
                        >
                            <div className="mb-4 flex flex-col gap-3 border-b border-white/[0.06] pb-4 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex items-center gap-3">
                                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 font-black text-amber-400">
                                        {barberIndex + 1}
                                    </span>
                                    <div>
                                        <h3 className="text-lg font-black">{barber.name}</h3>
                                        <p className="mt-0.5 text-xs text-slate-500">
                                            {barberAppointments.length} corte{barberAppointments.length === 1 ? "" : "s"} na agenda de hoje
                                        </p>
                                    </div>
                                </div>
                                <div className="flex gap-2 text-[10px] font-black uppercase tracking-wide">
                                    <span className="rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-amber-400">{pending} pendentes</span>
                                    <span className="rounded-lg bg-emerald-500/10 px-2.5 py-1.5 text-emerald-400">{validated} validados</span>
                                    <span className="rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-slate-400">{total} total</span>
                                </div>
                            </div>

                            <div className="space-y-3">
                                {visibleAppointments.map(appointment => {
                                    const isValidated = appointment.status === "concluido";
                                    const isCancelled = appointment.status === "cancelado";

                                    return (
                                        <article
                                            key={appointment.id}
                                            className="flex flex-col gap-4 rounded-xl border border-white/[0.07] bg-black/20 p-4 sm:flex-row sm:items-center sm:justify-between"
                                        >
                                            <div className="flex min-w-0 items-center gap-3">
                                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-sm font-black uppercase text-amber-400">
                                                    {(appointment.clientName || "C").slice(0, 1)}
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <h4 className="truncate font-extrabold">{appointment.clientName || "Cliente"}</h4>
                                                        <span className={`rounded-full border px-2 py-1 text-[9px] font-black uppercase tracking-wide ${statusStyle(appointment.status)}`}>
                                                            {appointment.status || "agendado"}
                                                        </span>
                                                    </div>
                                                    <p className="mt-1 truncate text-sm text-slate-400">
                                                        {appointment.serviceName || "Serviço"} · R$ {(appointment.price || 0).toFixed(2).replace(".", ",")}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between gap-4 border-t border-white/[0.06] pt-3 sm:justify-end sm:border-0 sm:pt-0">
                                                <span className="flex items-center gap-2 text-sm font-black text-amber-400">
                                                    <Icon name="Clock" className="h-4 w-4" />
                                                    {appointment.time || "--:--"}
                                                </span>
                                                {isValidated ? (
                                                    <span className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-emerald-400">
                                                        <Icon name="CheckCircle2" className="h-4 w-4" />
                                                        Validado
                                                    </span>
                                                ) : isCancelled ? (
                                                    <span className="text-xs font-black uppercase tracking-wide text-red-400">Cancelado</span>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleValidate(appointment.id)}
                                                        disabled={updatingAppointmentId === appointment.id}
                                                        className="flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-black uppercase tracking-wide text-black transition hover:bg-amber-400 disabled:cursor-wait disabled:opacity-60"
                                                    >
                                                        <Icon
                                                            name={updatingAppointmentId === appointment.id ? "RefreshCw" : "Check"}
                                                            className={`h-4 w-4 ${updatingAppointmentId === appointment.id ? "animate-spin" : ""}`}
                                                        />
                                                        {updatingAppointmentId === appointment.id ? "Validando..." : "Validar corte"}
                                                    </button>
                                                )}
                                            </div>
                                        </article>
                                    );
                                })}

                                {visibleAppointments.length === 0 && (
                                    <div className="flex flex-col items-center rounded-xl border border-dashed border-white/10 px-5 py-10 text-center">
                                        <Icon name="Scissors" className="mb-3 h-8 w-8 text-slate-600" />
                                        <h4 className="font-bold text-slate-300">Nenhum corte encontrado</h4>
                                        <p className="mt-1 text-sm text-slate-500">
                                            {barberAppointments.length === 0
                                                ? "Este barbeiro não tem atendimentos agendados para hoje."
                                                : "Tente mudar o filtro ou o termo de busca."}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </section>
                    ))}
                </div>
            )}
        </div>
    );
}
